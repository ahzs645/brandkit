// Vehicles: the brand on a vehicle in 3D. A wrap covers the body (its sides, its rear half or all
// of it) and a logo or fleet lettering sits on top, placed directly on the body. The 3D editor is
// in src/mockups/vehicle-studio.js; this view is its controls. Artwork comes from the open brand:
// its own vehicle designs (brand.vehicles.liveries, with their artwork files), its logos, a fleet
// layout set in its type, graphics in its colours and its patterns, or uploads. The vehicles are
// brandkit's; a brand only says what goes on them.

import { useEffect, useMemo, useRef, useState } from 'react'
import { colour } from '../../engine/brand.js'
import { download } from '../../export/render.js'
import { Select } from '../../ui/Select.jsx'
import { Field, Segmented } from '../ui.jsx'
import { OPPOSITE, SCHEMA, areasFor, createPlacement, defaultWrap, validateProject } from '../../mockups/vehicle-layout.js'
import { BackgroundPicker, backgroundLabel } from '../../mockups/BackgroundPicker.jsx'
import { freightProject } from '../../mockups/freight-project.js'
import { FREIGHT } from '../../mockups/freight.js'
import { MANUAL_STUDIES, plateFor, bookFor } from '../../mockups/manual-fleet.js'
import { originalProject } from '../../mockups/manual-art.js'
import { manualPaint, manualProject } from '../../mockups/manual-project.js'
import { hasProvinceFleet } from '../../engine/workspace-sections.js'
import { provinceFleet, featuredPickup } from '../../mockups/province-fleet.js'
import { PickupComparison, initialComparison, fleetDownloads } from '../../mockups/PickupComparison.jsx'
import { VehicleReferences } from '../../mockups/VehicleReferences.jsx'
import { ManualDrawing } from '../../mockups/ManualDrawing.jsx'
import { FLEET, unitSvg, WRAP_GRAPHIC_LABELS, backdrop, brandColours, fleetDefaults, fleetSvg, vehicleLogos, wrapColours, wrapGraphicSvg, wrapPatterns } from '../../mockups/vehicle-artwork.js'
import { vehicleModel, lengthOf } from '../../mockups/vehicle-models.js'
import { coverOptionsFor, SIDE_OPTIONS, configurationSummary, isArticulated } from '../../mockups/vehicle-configuration.js'
import { shapeOf } from '../../mockups/vehicle-registry.js'
import { vehicleModels, withBrandVehicle, withoutBrandVehicle } from '../../mockups/brand-vehicles.js'
import { BrandVehicleForm } from '../../mockups/BrandVehicleForm.jsx'
import { RigTurner } from '../../mockups/RigTurner.jsx'
import { CameraControls, VehicleGuideForm, ExactValue } from '../../mockups/VehicleSetup.jsx'
import { PrintPanels } from '../../mockups/PrintPanels.jsx'
import { VehicleDrawing } from '../../mockups/VehicleDrawing.jsx'
import { VectorStage } from '../../mockups/VectorStage.jsx'
import { PictureTracer } from '../../mockups/TracePicture.jsx'
import { LayerRow } from '../../mockups/LayerRow.jsx'
import { CombineControls, DrawButtons, DrawnControls, drawingChange, drawingFor, drawingTools } from '../../mockups/DrawnControls.jsx'
import { TEXT_LIMIT, drawnArtwork, showsOn, stretches } from '../../mockups/drawn-artwork.js'
import { sideSeen } from '../../mockups/vector-view.js'
import { VehicleCatalog } from '../../mockups/VehicleCatalog.jsx'
import { stageStyle } from '../../mockups/stage-backdrop.js'
import { ViewCube } from '../../mockups/ViewCube.jsx'
import { CameraPresets } from '../../mockups/CameraPresets.jsx'
import { SettingPicker } from '../../mockups/SettingPicker.jsx'
import { vehicleExamples } from '../../mockups/examples.js'
import { DesignLibrary, ReviewSummary, StagePeek, StudioTabs, Swatches } from '../../mockups/StudioChrome.jsx'
import { MockupProjects } from '../../mockups/MockupProjects.jsx'
import { readMockupDraft } from '../../mockups/mockup-draft.js'
import { vehicleReviewSheet } from '../../mockups/vehicle-review-sheet.js'
import { VEHICLE_FILE_TYPES, liveryFiles, liveryProblems, liveryProject } from '../../mockups/vehicle-livery.js'
import { Loading } from '../../ui/Loading.jsx'
import '../../mockups/mockup-studio.css'
import '../../mockups/vehicles.css'

const KIND_OPTIONS = [
  { value: 'none', label: 'None', title: 'No logo: the wrap alone' },
  { value: 'logo', label: 'Logo', title: 'One of the brand’s logos, as drawn' },
  { value: 'fleet', label: 'Fleet', title: 'The logo with a supporting line, a rule and the website' },
  { value: 'upload', label: 'Upload', title: 'Your own SVG, PNG, JPEG or WebP' }
]
const COVERAGE_OPTIONS = [
  { value: 'none', label: 'None', title: 'Paint only' },
  { value: 'sides', label: 'Sides', title: 'Both sides, front to back' },
  { value: 'rear', label: 'Rear half', title: 'The rear half of each side: on a work truck, its canopy or service body' },
  { value: 'full', label: 'Full body', title: 'Every painted panel: sides, hood and roof, front and rear' }
]
const fleetPages = {
  Van: ['V11', 'Vans'],
  Pickup: ['V09', 'Pickups and wagons'],
  'Service vehicle': ['V13', 'Van trucks'],
  Car: ['V07', 'Passenger cars']
}
const VIEWS = [['angle', 'Perspective'], ['side', 'Left'], ['opposite', 'Right'], ['front', 'Front'], ['rear', 'Rear'], ['hood', 'Above']]
const NEUTRALS = [['#ffffff', 'White'], ['#f3f2ee', 'Warm white'], ['#4b4f56', 'Graphite'], ['#16181c', 'Black']]

const storageKey = (brand) => `brandkit-vehicle-mockup:${brand.id}`
const svgUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

const rgb = (value) => [1, 3, 5].map((index) => parseInt(value.slice(index, index + 2), 16))
// Colours closer than this (in RGB) look the same on a body, so only the first is offered.
const alike = (a, b) => Math.hypot(...rgb(a).map((channel, index) => channel - rgb(b)[index])) < 28

/** Paint swatches: neutral body colours first (most fleets are white), then the brand's. */
const paintSwatches = (brand, guide = false) => {
  const out = guide ? [['#ffffff', 'White'], ['#252823', 'Manual black'], ['#ce222c', 'Vehicle red'], ['#56595b', 'Charcoal'], ['#f4df00', 'Equipment yellow']] : []
  const offer = (value, label) => { if (!out.some(([other]) => alike(other, value))) out.push([value, label]) }
  for (const [value, label] of NEUTRALS) offer(value, label)
  for (const key of Object.keys(brand.colours ?? {})) {
    const value = colour(brand, key)
    if (/^#[0-9a-f]{6}$/i.test(value ?? '')) offer(value.toLowerCase(), key)
  }
  return out.slice(0, 12)
}

const liveriesOf = (brand) => (Array.isArray(brand.vehicles?.liveries) ? brand.vehicles.liveries : [])
const fromLivery = (brand, livery, logos) => liveryProject(brand, livery, { logos: logos.map((logo) => logo.id), fleet: fleetDefaults(brand), wrapColours: wrapColours(brand) })

/** A brand file as a data URL, read through the brand's own source (its pack or folder). */
const fileUrl = async (source, path) => {
  const bytes = new Uint8Array(await source.read(path))
  let binary = ''
  for (let index = 0; index < bytes.length; index += 0x8000) binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000))
  return `data:${VEHICLE_FILE_TYPES[path.split('.').pop().toLowerCase()]};base64,${btoa(binary)}`
}

/** A new mockup uses an imported model; procedural designs remain available in saved projects. */
const startingProject = (brand, logos) => {
  const first = liveriesOf(brand).find((livery) => !vehicleModel(livery.model)?.legacy)
  if (first) { try { return fromLivery(brand, first, logos) } catch { /* fall through to the default */ } }
  const words = fleetDefaults(brand)
  const model = 'pickup'
  return {
    schema: SCHEMA, model, paint: '#ffffff', area: 'left', backdrop: 'studio',
    placements: { left: createPlacement('left', FLEET.width / FLEET.height, areasFor(model)) },
    artwork: { kind: logos.length ? 'fleet' : 'none', logo: logos[0]?.id ?? '', tagline: words.tagline, website: words.website, upload: null },
    wrap: defaultWrap(wrapColours(brand))
  }
}

const savedDraft = (brand, logos, patterns) => readMockupDraft({
  key: storageKey(brand),
  validate: (raw) => validateProject(raw, { logos: logos.map((logo) => logo.id), patterns: patterns.map((entry) => entry.id), files: liveryFiles(brand) })
})

const ArtworkHex = ({ value, onChange }) => {
  const [text, setText] = useState('')
  useEffect(() => { setText(value?.toUpperCase() ?? '') }, [value])
  return <input type="text" aria-label="Artwork hex" spellCheck={false} placeholder="#RRGGBB"
    maxLength={7} value={text} onBlur={() => setText(value?.toUpperCase() ?? '')}
    onChange={({ target }) => {
      setText(target.value)
      if (/^#?[a-f0-9]{6}$/i.test(target.value)) onChange('#' + target.value.slice(-6).toLowerCase())
    }} />
}

const Range = ({ label, value, shown, min, max, step, disabled, onLive, onCommit }) => (
  <label className="field">
    <span className="field__label vehicles__value"><span>{label}</span><output>{shown}</output></span>
    <input type="range" aria-label={label} aria-valuetext={shown} min={min} max={max} step={step} value={value} disabled={disabled}
      onChange={(event) => onLive(Number(event.target.value))} onPointerUp={onCommit} onKeyUp={onCommit} onBlur={onCommit} />
  </label>
)

export const Vehicles = ({ openManual, brand, fonts, source, requestedStudy, onStudyHandled, example, saveBrand, openGuides }) => {
  const logos = useMemo(() => { try { return vehicleLogos(brand, fonts) } catch { return [] } }, [brand, fonts])
  const patterns = useMemo(() => { try { return wrapPatterns(brand, fonts) } catch { return [] } }, [brand, fonts])
  const stage = useRef(null)
  const controls = useRef(null)
  const studio = useRef(null)
  const turned = useRef(null)
  const draw = useRef(null)
  const openInput = useRef(null)
  const uploadInput = useRef(null)
  const wrapInput = useRef(null)
  const [snap, setSnap] = useState(null)
  const [message, setMessage] = useState({ text: 'Preparing the vehicle…', error: false })
  // The first vehicle has nothing behind it while it loads; a later one keeps the last on show.
  const seen = useRef(false)
  const [failed, setFailed] = useState(null)
  const [panel, setPanel] = useState(example?.task ?? 'product')
  // The vector drawing over the 3D stage: false, true, or 'leaving' while it hands back to 3D.
  const [vector, setVector] = useState(false)
  useEffect(() => { studio.current?.setMode(panel === 'artwork' && !vector ? 'edit' : 'view') }, [panel, vector])
  const province = hasProvinceFleet(brand)
  const [compare, setCompare] = useState(false)
  const [pendingStudy, setPendingStudy] = useState(false)
  const [drawing, setDrawing] = useState(false)
  const [form, setForm] = useState(null)
  const [pendingVehicle, setPendingVehicle] = useState(null)
  const [reviewBusy, setReviewBusy] = useState(false)
  const [remapArea, setRemapArea] = useState('left')
  const [recovery, setRecovery] = useState(null)
  const [projectsResetKey, setProjectsResetKey] = useState(0)

  // The editor asks for artwork through this ref, so it always draws with the latest fonts.
  draw.current = {
    model: (path) => source.read(path),
    artwork: (artwork) => {
      if (artwork.kind === 'file') return fileUrl(source, artwork.file)
      if (artwork.kind === 'drawn') return svgUrl(drawnArtwork(artwork.drawing, { brand, fonts, patterns }).svg)
      const logo = logos.find((entry) => entry.id === artwork.logo) ?? logos[0]
      if (!logo) throw new Error(`${brand.name} has no logo to place. Upload artwork instead.`)
      if (artwork.kind === 'unit') return svgUrl(unitSvg({ brand, fonts, text: artwork.tagline, ink: logo.ink }))
      const svg = logo.make()
      return svgUrl(artwork.kind === 'fleet' ? fleetSvg({ brand, fonts, logoSvg: svg, ink: logo.ink, tagline: artwork.tagline, website: artwork.website }) : svg)
    },
    wrap: (wrap) => {
      if (wrap.source === 'file') return fileUrl(source, wrap.file)
      if (wrap.source === 'pattern') {
        const entry = patterns.find((item) => item.id === wrap.pattern) ?? patterns[0]
        if (!entry) throw new Error(`${brand.name} has no patterns. Choose a graphic or upload artwork.`)
        return svgUrl(entry.make())
      }
      return svgUrl(wrapGraphicSvg({ graphic: wrap.graphic, colours: wrap.colours, coverage: wrap.coverage }))
    }
  }

  useEffect(() => {
    let live = true
    let editor = null
    import('../../mockups/vehicle-studio.js').then(async ({ createVehicleStudio }) => {
      if (!live) return
      try {
        const draft = example ? {
          project: example.plate ? await originalProject(example.study, logos, example.plate)
            : example.study ? freightProject(example.study, logos) : fromLivery(brand, example.design, logos),
          storageKey: null
        } : savedDraft(brand, logos, patterns)
        // Installed Province packs predate vehicle projects. Start a new
        // workspace with the illustrated pickup and retain every saved draft.
        const fallback = province && !draft.project && !liveriesOf(brand).length
          ? await originalProject(featuredPickup, logos, provinceFleet[0].plate)
          : startingProject(brand, logos)
        if (!live) return
        setRecovery(draft.recovery)
        const options = {
          container: stage.current,
          project: draft.project,
          fallback,
          artworkUrl: (artwork) => draw.current.artwork(artwork),
          wrapUrl: (wrap) => draw.current.wrap(wrap),
          backdropFor: (id) => backdrop(id, brand),
          logos: logos.map((logo) => logo.id),
          patterns: patterns.map((entry) => entry.id),
          files: liveryFiles(brand),
          readModel: (path) => draw.current.model(path),
          storageKey: draft.storageKey,
          onRecovery: setRecovery,
          onPickArtwork: () => {
            setPanel('artwork')
            requestAnimationFrame(() => {
              if (!controls.current) return
              controls.current.scrollTop = 0
              if (matchMedia('(max-width: 1000px)').matches) {
                controls.current.scrollIntoView({ block: 'start' })
              }
            })
          },
          onChange: setSnap,
          onTurn: (camera) => turned.current?.(camera),
          onStatus: (text, error) => setMessage({ text, error })
        }
        editor = createVehicleStudio(options)
        studio.current = editor
        if (example?.task === 'artwork') editor.setMode('edit')
      } catch (error) {
        setFailed(error.message)
      }
    }).catch(() => live && setFailed('The vehicle editor could not be loaded. Reload the page to try again.'))
    return () => { live = false; editor?.dispose(); studio.current = null }
    // One editor for the brand (the view is keyed by it); new fonts redraw the artwork below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => { if (fonts) studio.current?.refreshArtwork() }, [fonts])

  const project = snap?.project
  const comparing = compare && project?.model === featuredPickup
  useEffect(() => { setCompare(false) }, [project?.model, projectsResetKey])
  useEffect(() => {
    if (comparing && window.matchMedia('(max-width: 760px)').matches) {
      stage.current?.parentElement.scrollIntoView({block:'center'})
    }
  }, [comparing])
  const freight = FREIGHT[shapeOf(project?.model)] || shapeOf(project?.model) === 'g17-box'
  const plateId = project?.manualView
  // The Province's manual pages belong to its own brand. Any other brand sees the shape alone,
  // unless a drawing was opened from the manual itself.
  const reference = province || plateId ? plateFor(project?.model,plateId) : null
  const matchCamera = (plate) => {
    setPanel('configure')
    studio.current?.useManualView(plate.id)
  }
  const usePhotoAngle = (camera) => {
    studio.current?.restoreCamera(camera)
    const bounds = stage.current?.getBoundingClientRect()
    if (bounds && (bounds.bottom < 0 || bounds.top > window.innerHeight)) {
      stage.current.scrollIntoView({ block: 'center' })
    }
  }
  const openPeriod = async ({model,plate,label}) => {
    const editor = studio.current
    if(!editor || pendingStudy) return
    setPendingStudy(true)
    try {
      const next = await originalProject(model,logos,plate)
      if (studio.current !== editor) return
      if(await editor.applyProject(next, label+' · Period markings applied.')) setProjectsResetKey(key=>key+1)
    } catch(error) {
      setMessage({text:error.message,error:true})
    } finally {
      setPendingStudy(false)
    }
  }
  const applyPeriod = async (plate) => {
    const editor = studio.current
    const next = await originalProject(project.model, logos, plate.id)
    if (!editor || studio.current !== editor || !await editor.applyProject(next,'Period markings applied.')) throw new Error('The manual design could not be applied.')
    setProjectsResetKey(key=>key+1)
    matchCamera(plate)
  }
  const [manualPage, manualTitle] = reference && snap?.model?.category==='Equipment' ? [reference.page,'Equipment'] : project?.model?.startsWith('v15-')?['V15','Trailers']:freight ? (['box-truck','g17-box'].includes(project.model) ? fleetPages['Service vehicle'] : [project.model === 'tractor' ? 'V14' : 'V15', 'Tractors and trailers']) : fleetPages[snap?.model?.category] ?? fleetPages.Car
  const areas = project ? areasFor(project.model, project.configuration) : {}
  const placement = project?.placements[project.area]
  if (snap?.ready) seen.current = true
  const editable = Boolean(snap?.ready && !snap.busy && !reviewBusy && !pendingStudy)
  const applyStudy = async (id, useBrand = false) => {
    const message = vehicleModel(id).label + ' applied. Choose Vector for the elevation sheet.'
    const plate = plateFor(id, id === project?.model ? plateId : null)
    if (province && plate && !useBrand) {
      await openPeriod(provinceFleet.find((item) => item.model === id))
      return
    }
    const design = plate ? manualProject(id,logos,plate.id) : freightProject(id, logos)
    if (!province) { delete design.manualView; delete design.camera }
    if (await studio.current?.applyProject(design, message)) {
      setProjectsResetKey(key => key + 1)
    }
  }
  useEffect(() => {
    if (editable && requestedStudy) {
      onStudyHandled(null)
      applyStudy(requestedStudy)
    }
  }, [editable, requestedStudy])
  const selectedLayer = snap?.selectedLayer ?? project?.layers?.find((layer) => layer.id === project.selectedLayerId)
  const layerEditable = editable && Boolean(selectedLayer && selectedLayer.visible && !selectedLayer.locked && !selectedLayer.unplaced)
  const run = (action) => (...args) => studio.current?.[action](...args)
  // --- The brand's own vehicles ---
  const ownVehicles = vehicleModels(brand)
  const ownPaint = (id) => {
    const value = ownVehicles.find((item) => item.id === id)?.colour
    return value && colour(brand, value)
  }
  const vehicleSaved = (next, id) => {
    // Said in the form: a design may need a panel this change takes away.
    const before = new Set(liveryProblems(brand))
    const problem = liveryProblems(next).find((text) => !before.has(text))
    if (problem) throw new Error(problem)
    saveBrand(next)
    setPendingVehicle(id)
  }
  // The stage opens a saved vehicle once the brand that holds it has been read again.
  useEffect(() => {
    if (!pendingVehicle || !editable || !vehicleModel(pendingVehicle)) return
    const id = pendingVehicle
    setPendingVehicle(null)
    const editor = studio.current
    Promise.resolve(project.model === id ? editor.reloadModel() : editor.setModel(id, { paint: ownPaint(id) })).then((shown) => {
      const spec = ownVehicles.find((item) => item.id === id)
      if (!shown || studio.current !== editor || !spec?.file || spec.thumbnail) return
      // A 3D file of the brand's own has no picture yet: the stage takes its first.
      const path = spec.file.replace(/\.glb$/i, '') + '.webp'
      saveBrand(withBrandVehicle(brand, { ...spec, thumbnail: path }, { [path]: editor.previewImage().split(',')[1] }))
    }).catch((error) => setMessage({ text: error.message, error: true }))
  }, [pendingVehicle, editable, brand])
  const removeVehicle = async (item) => {
    try {
      const next = withoutBrandVehicle(brand, item.id)
      if (!window.confirm(`Remove ${item.label} from ${brand.name}?`)) return
      const editor = studio.current
      if (project.model === item.id && !await editor.setModel(item.base ?? 'pickup')) return
      editor.forgetModel(item.id)
      saveBrand(next)
      setMessage({ text: `${item.label} removed from ${brand.name}.`, error: false })
    } catch (error) { setMessage({ text: error.message, error: true }) }
  }
  const reviewUnplaced = () => {
    const first = project.layers.find((layer) => layer.unplaced)
    if (first) run('selectLayer')(first.id)
    setPanel('artwork')
  }
  const commit = () => studio.current?.commit()
  const swatches = useMemo(() => paintSwatches(brand, Boolean(reference)), [brand, reference])
  const onCargo = project?.configuration?.cargoPaint && (project.area?.endsWith('-body') || project.area === 'rear')
  const panelPaint = onCargo ? project.configuration.cargoPaint : project?.paint
  const fleetItem = provinceFleet.find((item) => item.model === project?.model)
  const paintPages = reference && [...new Set([fleetItem.page, MANUAL_STUDIES[project.model].page, reference.page])]
    .map(page => ({ page, ...manualPaint(project.model, page) }))
    .filter((item, i, options) => i === options.findIndex(other => item.paint === other.paint && item.configuration?.cargoPaint === other.configuration?.cargoPaint))
  const guidePaint = paintPages && <section className="vehicle-paint">
    <h2>Guide colours</h2>
    <div className="mockup__row">{paintPages.map(({ page, paint, configuration }) =>
      <button key={page} type="button" className="button button--quiet" disabled={!editable}
        aria-pressed={project.paint === paint && project.configuration?.cargoPaint === configuration?.cargoPaint}
        onClick={() => run('useGuidePaint')(page)}>
        <span style={{background: paint}} />{configuration && <span style={{background: configuration.cargoPaint}} />}
        {page} paint
      </button>
    )}</div>
    <span className="field__hint">Keeps your artwork and camera angle.</span>
  </section>
  const wrapSwatches = useMemo(() => [...brandColours(brand).map((hex) => [hex, hex]), ...NEUTRALS.filter(([hex]) => !brandColours(brand).some((other) => alike(other, hex)))], [brand])
  const logoOptions = logos.map((logo) => ({ value: logo.id, label: logo.label, group: logo.group }))
  const allLiveries = liveriesOf(brand)
  const liveries = allLiveries.filter((livery) => !vehicleModel(livery.model)?.legacy || livery.project)
  const letteringFiles = [...new Set(allLiveries.flatMap((livery) => [livery.lettering?.file, ...(livery.project?.layers ?? []).map(layer => layer.artwork.file)]).filter(Boolean))]
  const wrapFiles = [...new Set(allLiveries.map((livery) => livery.wrap?.file || livery.project?.wrap?.file).filter(Boolean))]
  const design = { value: 'file', label: 'Design', title: 'The lettering from the brand’s own vehicle design' }
  const kindOptions = [...(logos.length ? KIND_OPTIONS : KIND_OPTIONS.filter((option) => ['none', 'upload'].includes(option.value))), ...(letteringFiles.length ? [design] : [])]
  if (logos.length) kindOptions.push({ value: 'unit', label: 'Unit number' })
  const sourceOptions = [
    { value: 'graphic', label: 'Graphic', title: 'A graphic in the brand’s colours' },
    ...(patterns.length ? [{ value: 'pattern', label: 'Pattern', title: 'One of the brand’s patterns' }] : []),
    { value: 'upload', label: 'Upload', title: 'Your own wrap artwork, drawn for the left side: front at its left edge' },
    ...(wrapFiles.length ? [{ value: 'file', label: 'Design', title: 'The wrap from the brand’s own vehicle design' }] : [])
  ]
  const wrap = project?.wrap
  const setWrap = (changes, options) => studio.current?.setWrap(changes, options)
  const kind = project?.artwork.kind

  const chooseKind = (next) => {
    if (next === 'upload' && !project?.artwork.upload) { uploadInput.current?.click(); return }
    if (next === 'file') { studio.current?.setArtwork({ kind: 'file', file: project?.artwork.file || letteringFiles[0] }); return }
    if (next === 'unit') { studio.current?.setArtwork({ kind: next, tagline: '0000-0000' }); return }
    studio.current?.setArtwork({ kind: next })
  }
  const chooseSource = (next) => {
    if (next === 'upload' && !wrap?.upload) { wrapInput.current?.click(); return }
    if (next === 'file') { setWrap({ source: 'file', file: wrap.file || wrapFiles[0] }); return }
    setWrap({ source: next, ...(next === 'pattern' && !wrap.pattern ? { pattern: patterns[0]?.id ?? '' } : {}) })
  }
  const [savingModel, setSavingModel] = useState(false)
  const exportModel = async () => {
    setSavingModel(true)
    try {
      const bytes = await studio.current.exportGlb()
      download(bytes, `${brand.id}-${project.model}.glb`, 'model/gltf-binary')
      setMessage({ text: '3D model exported with visible artwork.', error: false })
    } catch (error) { setMessage({ text: error.message, error: true }) } finally { setSavingModel(false) }
  }
  const exportImage = async () => {
    const blob = await studio.current?.exportPng()
    if (blob) download(blob, `${brand.id}-${project.model}-${snap.view}.png`)
  }
  const overhead = project?.layers.some((layer) => layer.visible && !layer.unplaced && layer.artwork.kind !== 'none' && ['hood', 'canopy-roof'].includes(layer.area))
  const exportReview = async () => {
    if (!studio.current || !project) return
    const originalCamera = snap.camera
    const originalProject = JSON.stringify(studio.current.project)
    setReviewBusy(true)
    try {
      const images = []
      const detail = overhead ? ['hood', 'Above'] : snap.projection === 'orthographic' ? ['front', 'Front'] : ['angle', 'Perspective']
      const reviewViews = [detail, ['side', 'Left side'], ['opposite', 'Right side'], ['rear', 'Rear']]
      for (const [view, label] of reviewViews) {
        studio.current.cameraView(view)
        const blob = await studio.current.exportPng()
        if (!blob) throw new Error('A review view could not be rendered. Try again when the vehicle finishes loading.')
        const dataUrl = await new Promise((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = () => reject(new Error('A review image could not be read.')); reader.readAsDataURL(blob) })
        if (JSON.stringify(studio.current.project) !== originalProject) throw new Error('The design changed during export. Export the review sheet again to capture a consistent set of views.')
        images.push({ label, dataUrl })
      }
      const svg = vehicleReviewSheet({ brand: brand.name, model: vehicleModel(project.model).label, configuration: configurationSummary(project.model, project.configuration), project, images })
      download(svg, `${brand.id}-vehicle-review.svg`, 'image/svg+xml')
      setMessage({ text: 'Four-view review sheet exported with artwork dimensions.', error: false })
    } catch (error) { setMessage({ text: error.message, error: true }) } finally { studio.current?.restoreCamera(originalCamera); setReviewBusy(false) }
  }
  // --- Artwork drawn here: words, shapes and patterns ---
  const drawn = kind === 'drawn' ? selectedLayer?.artwork.drawing : null
  const drawContext = { brand, fonts, patterns }
  const changeDrawing = (changes, { live = false } = {}) => {
    const next = drawingChange(drawn, changes, selectedLayer.placement, drawContext)
    if (!next) { setMessage({ text: 'Those shapes do not overlap.', error: true }); return }
    return run('setDrawing')(next.drawing, { live, placement: next.placement, aspect: next.aspect })
  }
  const addDrawing = ({ type, choice, area = project.area, placement, aspect, drawing: ready }) => {
    const paint = project.configuration?.cargoPaint && (area.endsWith('-body') || area === 'rear') ? project.configuration.cargoPaint : project.paint
    const wrapped = wrap?.coverage === 'full' || (wrap?.coverage !== 'none' && /^(left|right)/.test(area))
    const drawing = ready ?? drawingFor({ type, choice, aspect }, showsOn(brandColours(brand), [paint, ...(wrapped ? wrap.colours : [])]))
    const { width, height } = drawnArtwork(drawing, drawContext)
    setPanel('artwork')
    return run('draw')(drawing, { area, placement: placement ?? { u: 0, v: 0, rotation: 0, width: Math.min(areas[area].width * 0.4, areas[area].height * 0.6 * width / height) }, aspect: width / height })
  }
  const choosePicture = useRef(null)
  const drawTools = useMemo(() => drawingTools(patterns), [patterns])
  const textAspect = useMemo(() => { const { width, height } = drawnArtwork(drawingFor({ type: 'text' }, '#000000'), drawContext); return width / height }, [brand, fonts])
  // --- 3D, its parallel views, or the drawing ---
  const vectorView = useRef('sheet')
  const vectorEdit = {
    select: (id) => { if (snap?.selectedLayer?.id !== id) run('selectLayer')(id, { keepCamera: true }); setPanel('artwork') },
    place: (placement) => run('setPlacement')(placement, { live: true }),
    commit: run('commit'),
    cancel: (placement) => { run('setPlacement')(placement, { live: true }); run('commit')() },
    reshape: (placement, ratio) => run('setDrawing')({ ...drawn, ratio }, { placement, aspect: ratio }),
    remove: () => run('removeLayer')()
  }
  const chooseProjection = (value) => {
    if (value === 'vector') {
      setCompare(false)
      setVector(true)
      if (matchMedia('(max-width: 760px)').matches) stage.current?.closest('.mockup__stage-panel').scrollIntoView({ block: 'start' })
      return
    }
    run('setProjection')(value)
    if (vector) setVector('leaving')
  }
  const exportVector = async () => {
    try {
      const options = await studio.current.drawing(brand.name)
      const { svg, value, label } = options.find((item) => item.value === vectorView.current) ?? options[0]
      download(svg, `${brand.id}-${project.model}-${value}.svg`, 'image/svg+xml')
      setMessage({ text: `${label} downloaded. The body and markings are separate groups.${svg.includes('<image ') ? ' Some artwork is embedded as an image, apart from the vehicle’s paths.' : ''} Verify dimensions on the vehicle before production.`, error: false })
    } catch (error) { setMessage({ text: error.message, error: true }) }
  }
  const save = () => {
    if (!studio.current) return
    download(studio.current.saveProject(), `${brand.id}-vehicle-mockup.json`, 'application/json')
    setMessage({ text: 'Mockup saved. Open it again here to keep editing.', error: false })
  }
  const fileChosen = (handler) => async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (file) await handler(file)
  }

  if (failed) return <div className="view"><section className="panel"><h2>Vehicles</h2><p className="notice notice--error" role="alert">{failed}</p></section></div>

  return (
    <div className="view mockup vehicles">
      {form && <BrandVehicleForm brand={brand} initial={form.id} startFrom={shapeOf(project?.model)} onSave={vehicleSaved} onClose={() => setForm(null)} />}
      {drawing === 'manual' && <ManualDrawing label={snap.model.label} model={project.model} initial={plateId} onCamera={matchCamera} onApply={applyPeriod} onClose={() => setDrawing(false)}/>}
      {drawing === 'panels' && <PrintPanels studio={studio} brand={brand} project={project} model={vehicleModel(project.model).label} configuration={configurationSummary(project.model, project.configuration)} areas={areas} onClose={() => setDrawing(false)} />}
      {drawing === 'camera' && <VehicleDrawing parallel={snap?.projection==='orthographic'} brand={brand} studio={studio} model={project.model} onClose={() => setDrawing(false)} />}
      <section className="panel mockup__stage-panel" aria-label="Vehicle mockup">
        <div className="mockup__toolbar">
          <div className="mockup__title"><strong>{project ? vehicleModel(project.model)?.label : 'Vehicle'}</strong><span>{project ? `${configurationSummary(project.model, project.configuration) || project.paint.toUpperCase()} · ${project.layers?.length ?? 0} artwork ${project.layers?.length === 1 ? 'layer' : 'layers'}${vehicleModel(project.model)?.legacy ? ' · legacy asset' : ''}` : 'Preparing the vehicle…'}</span></div>
          <div className="mockup__actions vehicles__files">
            <button type="button" className="button button--quiet" onClick={() => openInput.current?.click()} disabled={!editable}>Open…</button>
            <input ref={openInput} type="file" accept=".json,application/json" hidden onChange={fileChosen(async (file) => {
              if (file.size > 20 * 1024 * 1024) { setMessage({ text: 'That file is too large to be a mockup.', error: true }); return }
              if (await studio.current?.openProject(await file.text())) setProjectsResetKey((key) => key + 1)
            })} />
            <button type="button" className="button button--quiet" onClick={save} disabled={!editable}>Save mockup</button>
            {vector ? <button type="button" className="button" onClick={exportVector} disabled={!editable}>Download SVG</button>
              : <button type="button" className="button" onClick={exportImage} disabled={!editable}>Export PNG</button>}
          </div>
        </div>
        <div className="mockup__tools">
          <fieldset disabled={!editable}><Segmented label="Model projection" value={vector === true ? 'vector' : snap?.projection ?? 'perspective'} onChange={chooseProjection} options={[
            { value: 'perspective', label: '3D', title: 'Rotate the imported three-dimensional model' },
            { value: 'orthographic', label: '2D views', title: 'Parallel elevations of the same 3D geometry and artwork' },
            { value: 'vector', label: 'Vector', title: 'The flat drawing as editable vector paths: move artwork here and it moves in 3D' }
          ]} /></fieldset>
          {reference && <button type="button" className="button button--quiet" disabled={!editable} onClick={() => setDrawing('manual')}>Manual artwork</button>}
          {reference && project?.model === featuredPickup && <button type="button" className="button button--quiet vehicles__compare-toggle" aria-pressed={compare}
            disabled={!editable} onClick={() => {
              if(!compare) studio.current?.restoreCamera(initialComparison.camera)
              setCompare(!compare)
            }}>Compare models</button>}
          {panel === 'artwork' && !vector && snap?.projection !== 'orthographic' && <fieldset className="vehicles__drag-mode" disabled={!editable}><Segmented label="What dragging does" value={snap?.mode ?? 'edit'} onChange={run('setMode')} options={[
            { value: 'edit', label: 'Edit artwork', title: 'Drag the logo; corners resize it, the round handle turns it' },
            { value: 'view', label: 'Rotate', title: 'Drag to turn the vehicle; scroll or pinch to zoom' }
          ]} /></fieldset>}
          <div className="mockup__history">
            <button type="button" aria-label="Undo" className="button button--quiet" onClick={run('undo')} disabled={!snap?.canUndo || snap?.busy || reviewBusy} title="Undo (Ctrl+Z)">Undo</button>
            <button type="button" aria-label="Redo" className="button button--quiet" onClick={run('redo')} disabled={!snap?.canRedo || snap?.busy || reviewBusy} title="Redo (Ctrl+Shift+Z)">Redo</button>
          </div>
        </div>
        {recovery && <div className="mockup__recovery" role="status"><p>{recovery.message}</p>{recovery.raw !== null && <button type="button" className="button button--quiet" onClick={() => download(recovery.raw, `${brand.id}-vehicle-recovered-draft.json`, 'application/json')}>Download recovered draft</button>}</div>}
        <StagePeek><div className={'vehicle-workspace'+(comparing?' vehicle-workspace--compare':'')}>
        {comparing && <PickupComparison disabled={!editable} onAngle={usePhotoAngle} close={()=>setCompare(false)} />}
        <div ref={stage} className="mockup__stage3d vehicle-stage" style={stageStyle(backdrop(project?.backdrop ?? 'studio', brand))} data-mode={snap?.mode ?? 'edit'} data-projection={snap?.projection} data-renderer={snap?.renderer} data-backdrop={project?.backdrop ?? 'studio'}>
          {reference && <button type="button" className="button vehicle-stage__manual" disabled={!editable} onClick={() => matchCamera(reference)}>{reference.page} angle</button>}
          {(snap?.projection === 'perspective' || snap?.model?.fidelity === 'reference') && <button type="button" className="button vehicle-stage__convert" disabled={!editable} onClick={() => setDrawing('camera')}>
            <svg aria-hidden="true" width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
              <path d="M3 4h14M3 15Q3 4 10 4t7 11"/><path fill="white" d="M1 13h4v4H1zM15 13h4v4h-4zM8 2h4v4H8z"/>
            </svg>
            Convert to SVG
          </button>}
          {!seen.current && !message.error && <Loading shape="stage" cover label="Preparing the vehicle…" />}
          <ViewCube camera={snap?.camera} turned={turned} disabled={!editable} onAim={run('aim')} onDrag={run('adjustCamera')} />
          <div className="mockup__views vehicle-stage__views" role="group" aria-label="Camera">
            {VIEWS.filter(([id]) => snap?.projection !== 'orthographic' || id !== 'angle').map(([id, label]) => <button key={id} type="button" disabled={!editable} aria-pressed={snap?.view === id} onClick={() => run('cameraView')(id, null, { keepTurn: true })}>{label}</button>)}
          </div>
          {vector && project && <VectorStage name={brand.name} draw={() => studio.current.drawing(brand.name, { live: true })} swing={run('swing')} waiting="Drawing the five sides…"
            version={project} ready={snap.ready && !snap.busy} layers={project.layers.map((layer) => ({ ...layer, stretches: stretches(layer.artwork.drawing) }))} areas={areas} selectedId={snap.selectedLayer?.id} edit={vectorEdit}
            tools={drawTools} onDraw={addDrawing} onPicture={() => choosePicture.current?.()} textAspect={textAspect}
            words={drawn?.type === 'text' && !drawn.text.includes('\n') ? { value: drawn.text, limit: TEXT_LIMIT, change: (text) => changeDrawing({ text }, { live: true }), done: commit } : null}
            side={snap.projection === 'orthographic' ? snap.view : sideSeen(snap.camera)} disabled={!editable} leaving={vector === 'leaving'} onView={(value) => { vectorView.current = value }}
            onError={(error) => { setVector(false); setMessage({ text: error.message, error: true }) }} onLeft={() => setVector((now) => now === 'leaving' ? false : now)} />}
        </div>
        </div></StagePeek>
        <p className={`mockup__status vehicle-stage__status${message.error ? ' mockup__status--error vehicle-stage__status--error' : ''}`} role={message.error ? 'alert' : 'status'}>{message.text}</p>
        <div className="mockup__footer">
          <span className="mockup__hint">{vector ? 'Drag artwork to move it here and in 3D · draw text, shapes and patterns with the tools below · scroll or pinch to zoom' : snap?.projection === 'orthographic' ? 'Parallel views · select a mark to edit it' : snap?.mode === 'view' ? 'Select a mark to edit · drag to turn · scroll or pinch to zoom' : 'Drag the logo · corners resize · the round handle turns it (Shift: 15° steps) · arrow keys nudge'}</span>
          {snap?.model && <span className="mockup__credits">{snap.model.fidelity === 'reference'
            ? reference && openManual ? <span>Brandkit study · <button type="button" className="link" onClick={()=>openManual(bookFor(reference.page),reference.page)}>BC {reference.page.startsWith('V')?'Vehicle':'General'} Manual · {reference.page}</button></span>
            : snap.model.manualPage ? <span>{snap.model.own ? `${brand.name}’s own vehicle, on a brandkit study` : 'Brandkit study'}</span>
            : <span>Brandkit study · <a href={snap.model.source} target="_blank" rel="noopener noreferrer">{snap.model.title}</a></span>
            : snap.model.source
            ? <span>Model: <a href={snap.model.source} target="_blank" rel="noopener noreferrer">{snap.model.title}</a>, {[snap.model.creator, snap.model.licenceUrl ? null : snap.model.licence].filter(Boolean).join(' · ')}{snap.model.licenceUrl && <> · <a href={snap.model.licenceUrl} target="_blank" rel="noopener noreferrer">{snap.model.licence}</a></>}</span>
            : <span>{snap.model.own ? [snap.model.label, snap.model.creator, snap.model.licence].filter(Boolean).join(' · ') : `${snap.model.label}: drawn for brandkit`}</span>}</span>}
        </div>
      </section>

      <aside ref={controls} className="panel mockup__controls mockup__controls--tabs vehicles__controls" aria-label="Mockup settings">
        <StudioTabs label="Vehicle tasks" idPrefix="vehicle" value={panel} onChange={setPanel} tabs={[{ id: 'product', label: 'Product' }, { id: 'configure', label: 'Configure' }, { id: 'artwork', label: 'Artwork', count: snap?.unplacedCount }, { id: 'review', label: 'Review' }]} />
        <div role="tabpanel" id="vehicle-panel-product" aria-labelledby="vehicle-tab-product" hidden={panel !== 'product'}>
          {province && reference && reference.page.startsWith('G') && guidePaint}
          {province && <DesignLibrary brand={brand} kind="vehicles" title="1977 fleet" designs={[]}
            examples={provinceFleet.filter(item=>!liveries.some(l=>l.id===item.id && l.project?.manualView===item.plate))}
            value={project?.manualView && 'bc-'+project.model} disabled={!editable} onChoose={openPeriod} />}
          <DesignLibrary brand={brand} kind="vehicles" designs={liveries} examples={province ? [] : vehicleExamples(brand, logos)} value={liveries.some((item) => item.id === project?.livery && item.model !== project.model) ? null : project?.livery}
            disabled={!editable} onChoose={async (livery) => {
              if (await studio.current?.applyProject(fromLivery(brand, livery, logos), `${livery.label ?? livery.id} applied.`)) setProjectsResetKey((key) => key + 1)
            }} />
          <section className="vehicle-library">
            <div className="mockup__heading"><h2>Vehicle library</h2>
              {saveBrand && <button type="button" className="button button--quiet button--small" disabled={!editable} onClick={() => setForm({})}>Add a vehicle…</button>}</div>
            <p className="field__hint">{ownVehicles.length ? `${brand.name}’s own vehicles come first, then the shapes every brand shares.` : 'Every brand shares these shapes.'} Your artwork stays when you switch: place it on the new vehicle in Artwork.</p>
            {ownVehicles.length > 0 && saveBrand && <ul className="vehicle-library__own">{ownVehicles.map((item) => <li key={item.id}><span>{item.label}</span>
              <button type="button" className="link" disabled={!editable} aria-label={`Change ${item.label}`} onClick={() => setForm({ id: item.id })}>Change</button>
              <button type="button" className="link" disabled={!editable} aria-label={`Remove ${item.label}`} onClick={() => removeVehicle(item)}>Remove</button></li>)}</ul>}
            <VehicleCatalog brand={brand} source={source} value={project?.model} disabled={!editable} onChange={(id) => run('setModel')(id, { paint: ownPaint(id) })} />
          </section>
          <details className="mockup__more"><summary>Configurable work trucks</summary><section>
            <p className="field__hint">Generic work trucks with canopy, service body and rack options. Choose a truck to see compatible parts in Configure.</p>
            {['truck-canopy','truck-service'].map(id => <button type="button" key={id} className="button button--quiet" aria-pressed={project?.model===id} disabled={!editable} onClick={async () => {
              if (project?.model === id || await studio.current?.setModel(id)) setPanel('configure')
            }}>{vehicleModel(id).label}</button>)}
          </section></details>
          <details className="mockup__more"><summary>{province ? 'Fleet references' : 'Marked examples'}</summary><section>
            {province && <h2>1977 manuals</h2>}
            <p className="field__hint">{province ? 'Open the colour Vehicle Manual designs.' : `Large vehicles with ${brand.name}’s logo and sample unit numbers in place.`} This replaces the mockup. Undo restores it.</p>
            {Object.entries({...MANUAL_STUDIES, trailer: FREIGHT.trailer, 'box-truck': FREIGHT['box-truck']}).map(([id, spec]) => <div key={id} className="freight-study">
              <button type="button" className="button button--quiet" disabled={!editable} onClick={() => applyStudy(id)}><img alt="" loading="lazy" src={vehicleModel(id).thumbnail} />{vehicleModel(id).label}</button>
              {province && openManual && <button type="button" className="link" aria-label={`See ${vehicleModel(id).label} on ${spec.page}`} onClick={() => openManual(bookFor(spec.page), spec.page)}>{spec.page}</button>}
            </div>)}
            <p className="field__hint">The models use estimated dimensions. Check the actual panels before production.</p>
            {province && openManual && <>
            <button type="button" className="link" onClick={() => openManual('vehicle', manualPage)}>
              Province {manualTitle.toLowerCase()} · {manualPage}
            </button>
            {!freight && <button type="button" className="link" onClick={() => openManual('hydro', 'H44')}>BC Hydro light vehicles · H44</button>}
            </>}
          </section></details>

        </div>

        <div role="tabpanel" id="vehicle-panel-configure" aria-labelledby="vehicle-tab-configure" hidden={panel !== 'configure'}>
        {guidePaint}
        <fieldset className="vehicles__fieldset" disabled={!editable}>
        <section>
          <h2>{project?.configuration ? 'Components and finish' : 'Body paint'}</h2>
          {project?.configuration?.cargoPaint && <>
            <span className="field__label">{isArticulated(project.model) ? 'Trailer paint' : 'Box paint'}</span>
            <Swatches label="Cargo paint" colours={swatches} value={project.configuration.cargoPaint} onPick={(cargoPaint) => run('setConfiguration')({ cargoPaint })} />
          </>}
          {project?.configuration?.cover && <>
            {['pickup', 'truck-canopy'].includes(shapeOf(project.model)) && <Field label="Bed cover"><Select value={project.configuration.cover} options={coverOptionsFor(project.model)} onChange={(cover) => run('setConfiguration')({ cover })} disabled={!editable} /></Field>}
            {!['open', 'tonneau', 'service'].includes(project.configuration.cover) && <Field label="Canopy sides"><Select value={project.configuration.sides} options={SIDE_OPTIONS} onChange={(sides) => run('setConfiguration')({ sides })} disabled={!editable} /></Field>}
            {shapeOf(project.model) !== 'pickup' && <label className="mockup__check"><input type="checkbox" checked={project.configuration.rack} onChange={(event) => run('setConfiguration')({ rack: event.target.checked })} /><span>{project.configuration.cover === 'open' ? 'Bed-mounted ladder rack' : 'Roof / ladder rack'}</span></label>}
            {!['open', 'tonneau'].includes(project.configuration.cover) && <><label className="mockup__check"><input type="checkbox" checked={!project.configuration.canopyPaint} onChange={(event) => run('setConfiguration')({ canopyPaint: event.target.checked ? null : '#30383e' })} /><span>Match {project.configuration.cover === 'service' ? 'service body' : 'canopy'} to body paint</span></label>{project.configuration.canopyPaint && <><span className="field__label">{project.configuration.cover === 'service' ? 'Service body' : 'Canopy'} paint</span><Swatches label="Component paint" colours={swatches} value={project.configuration.canopyPaint} onPick={(canopyPaint) => run('setConfiguration')({ canopyPaint })} onLive={(canopyPaint) => run('setConfiguration')({ canopyPaint })} onCommit={() => {}} /></>}</>}
          </>}
          {shapeOf(project?.model) === 'pickup' && <p className="field__hint">Open bed and retractable tonneau use the original model’s components.</p>}
          {project?.configuration && <span className="field__label">{freight ? 'Cab paint' : 'Paint'}</span>}
          <Swatches label="Body paint" colours={swatches} value={project?.paint} onPick={(value) => run('setPaint')(value)} onLive={(value) => run('setPaint')(value, { live: true })} onCommit={commit} />
          {Boolean(snap?.unplacedCount) && <div className="mockup__warning"><strong>{snap.unplacedCount} artwork {snap.unplacedCount === 1 ? 'layer retained' : 'layers retained'}</strong><p>Restore its original component or choose a new surface in Artwork.</p><button type="button" className="button button--quiet" onClick={reviewUnplaced}>Review unplaced artwork</button></div>}
        </section>

        {reference && <section className="manual-presets">
          <h2>1977 manual</h2>
          <p className="field__hint">Choose a view to compare angles, download the manual SVG or restore period markings.</p>
          <button type="button" className="button button--quiet" disabled={!editable} onClick={() => setDrawing('manual')}>{reference.page} · {reference.title}</button>
          <button type="button" className="link" disabled={!editable} onClick={()=>applyStudy(project.model, true)}>Use {brand.name} markings</button>
          <VehicleReferences key={project.model} model={project.model} disabled={!editable} onAngle={usePhotoAngle} />
        </section>}
        {isArticulated(project?.model) && <RigTurner camera={snap?.camera} disabled={!editable} onTurn={run('turnRig')} onPose={run('poseCamera')} onPerspective={() => run('setProjection')('perspective')} />}
        {vector === true && <p className="notice">The viewpoint is for 3D. <button type="button" className="link" onClick={() => chooseProjection('perspective')}>Back to 3D</button></p>}
        <CameraPresets camera={snap?.camera} onAim={run('aim')} />
        <CameraControls camera={snap?.camera} model={project?.model} onChange={run('adjustCamera')} reset={() => run('cameraView')('angle')} />
        <SettingPicker value={project?.backdrop} onChange={run('setBackdrop')} />
        <BackgroundPicker brand={brand} value={project?.backdrop ?? 'studio'} onChange={run('setBackdrop')} />
        <section>
          <h2>Wrap</h2>
          <div className="vehicles__grid2"><Segmented label="Wrap coverage" value={wrap?.coverage ?? 'none'} onChange={(coverage) => setWrap({ coverage })} options={COVERAGE_OPTIONS} /></div>
          {wrap && wrap.coverage !== 'none' && <>
            <Segmented label="Wrap artwork" value={wrap.source} onChange={chooseSource} options={sourceOptions} />
            {snap?.wrapPreview && <div className="mockup__preview vehicles__preview--wide"><img src={snap.wrapPreview} alt="The wrap artwork, as drawn for the left side" /></div>}
            {wrap.source === 'graphic' && <>
              <Field label="Graphic">
                <Select value={wrap.graphic} options={Object.entries(WRAP_GRAPHIC_LABELS).map(([value, label]) => ({ value, label }))} onChange={(graphic) => setWrap({ graphic })} />
              </Field>
              {[0, 1].map((index) => (
                <div key={index} className="vehicles__colour-row">
                  <span className="field__label">{index ? 'Second colour' : 'Main colour'}</span>
                  <Swatches label={index ? 'Second wrap colour' : 'Main wrap colour'} colours={wrapSwatches} value={wrap.colours[index]}
                    onPick={(value) => setWrap({ colours: wrap.colours.map((old, i) => (i === index ? value : old)) })}
                    onLive={(value) => setWrap({ colours: wrap.colours.map((old, i) => (i === index ? value : old)) }, { live: true })} onCommit={commit} />
                </div>
              ))}
            </>}
            {wrap.source === 'pattern' && (
              <Field label="Pattern">
                <Select value={wrap.pattern} options={patterns.map((entry) => ({ value: entry.id, label: entry.label }))} onChange={(next) => setWrap({ pattern: next })} />
              </Field>
            )}
            {wrap.source === 'upload' && <p className="field__hint">{wrap.upload?.name} · drawn for the left side, its front at the artwork’s left edge.</p>}
            {wrap.source === 'file' && wrapFiles.length > 1 && (
              <Field label="Design">
                <Select value={wrap.file} options={wrapFiles.map((path) => ({ value: path, label: path.split('/').pop() }))} onChange={(file) => setWrap({ file })} />
              </Field>
            )}
            {wrap.source === 'upload' && <button type="button" className="button button--quiet mockup__wide" onClick={() => wrapInput.current?.click()}>{wrap.upload ? 'Replace wrap artwork…' : 'Upload wrap artwork…'}</button>}
            <Range label="Scale" value={wrap.scale} shown={`${Math.round(wrap.scale * 100)}%`} min="1" max="4" step="0.05" disabled={!editable}
              onLive={(scale) => setWrap({ scale }, { live: true })} onCommit={commit} />
            <div className="mockup__grid2">
              <Range label="Across" value={wrap.offsetU} shown={wrap.offsetU.toFixed(2)} min="-1" max="1" step="0.01" disabled={!editable}
                onLive={(offsetU) => setWrap({ offsetU }, { live: true })} onCommit={commit} />
              <Range label="Up" value={wrap.offsetV} shown={wrap.offsetV.toFixed(2)} min="-1" max="1" step="0.01" disabled={!editable}
                onLive={(offsetV) => setWrap({ offsetV }, { live: true })} onCommit={commit} />
            </div>
            <label className="mockup__check">
              <input type="checkbox" checked={wrap.mirror} onChange={(event) => setWrap({ mirror: event.target.checked })} />
              <span>Mirror on the right side, so the design leads from the front on both sides</span>
            </label>
            <p className="field__hint">The wrap covers painted panels only; glass, lights and trim stay clear. Logos and lettering sit on top of it.</p>
          </>}
          <input ref={wrapInput} type="file" hidden accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg" onChange={fileChosen((file) => studio.current?.upload(file, { target: 'wrap' }))} />
        </section>

        </fieldset>
        </div>

        <div role="tabpanel" id="vehicle-panel-artwork" aria-labelledby="vehicle-tab-artwork" hidden={panel !== 'artwork'}>
        {selectedLayer && !selectedLayer.unplaced && kind !== 'none' && <section className="vehicle-ink">
          <div className="mockup__heading">
            <h2>{selectedLayer.name}</h2>
            <span className="field__hint">{areas[selectedLayer.area]?.label}</span>
          </div>
          {snap?.preview && <div className="mockup__preview" style={{background: panelPaint}}><img src={snap.preview} alt="The logo artwork being placed" /></div>}
          {selectedLayer.locked && <button type="button" disabled={!editable} className="button button--quiet" onClick={() => run('updateLayer')({locked:false})}>Unlock artwork</button>}
          {!selectedLayer.visible && <button type="button" disabled={!editable} className="button button--quiet" onClick={() => run('updateLayer')({visible:true})}>Show artwork</button>}
          {drawn ? <fieldset className="vehicles__fieldset" disabled={!layerEditable}>
            <DrawnControls key={selectedLayer.id} drawing={drawn} brand={brand} fonts={fonts} patterns={patterns} colours={swatches} disabled={!layerEditable} change={changeDrawing} commit={commit}>
              <CombineControls layer={{ ...selectedLayer, drawing: drawn }} context={drawContext} disabled={!layerEditable} exchange={run('exchangeDrawings')} onError={(text) => setMessage({ text, error: true })}
                others={project.layers.filter((layer) => layer.artwork.kind === 'drawn' && layer.id !== selectedLayer.id && layer.area === selectedLayer.area && !layer.unplaced && layer.visible && !layer.locked).map((layer) => ({ ...layer, drawing: layer.artwork.drawing }))} />
            </DrawnControls>
          </fieldset> : <fieldset className="vehicles__fieldset" disabled={!layerEditable}>
            <div className="mockup__heading">
              <span className="field__label">Artwork colour</span>
              {project.artwork.ink
                ? <button type="button" className="link" onClick={() => run('setArtwork')({ink:null})}>Restore original</button>
                : <span className="field__hint">Original</span>}
            </div>
            <Swatches label="Artwork colour" colours={swatches} value={project.artwork.ink}
              onPick={ink => run('setArtwork')({ink})} onLive={ink => run('setArtwork')({ink}, {live:true})} onCommit={commit} />
            <div className="mockup__row">
              <ArtworkHex key={selectedLayer.id} value={project.artwork.ink} onChange={ink => run('setArtwork')({ ink })} />
              <span className="field__hint">This layer only</span>
            </div>
          </fieldset>}
        </section>}
        <section className="vehicles__layers" aria-label="Artwork layers">
          <div className="mockup__heading"><h2>Artwork layers</h2><button type="button" className="button button--quiet" disabled={!editable} onClick={() => run('addLayer')()}>+ Add layer</button></div>
          <DrawButtons disabled={!editable} onPicture={() => choosePicture.current?.()} onDraw={(type) => addDrawing({ type, choice: drawTools[type]?.[0].value })} />
          {[false, true].map((unplaced) => {
            const layers = project?.layers?.filter((layer) => Boolean(layer.unplaced) === unplaced) ?? []
            return layers.length > 0 && <div key={String(unplaced)} className="vehicles__layer-group">
              {unplaced && <h3>Unplaced artwork</h3>}
              <div className="mockup__layers" role="list" aria-label={unplaced ? 'Unplaced artwork' : 'Placed artwork'}>{layers.map((layer) => <LayerRow key={layer.id} id={layer.id} name={layer.name}
                type={layer.artwork?.drawing?.type ?? (layer.artwork?.kind === 'unit' ? 'text' : 'logo')} visible={layer.visible} locked={layer.locked} selected={project.selectedLayerId === layer.id} disabled={!editable}
                detail={layer.unplaced ? layer.unplacedReason : `${areas[layer.area]?.label ?? layer.area} · ${Math.round(layer.placement.width * 1000)} mm`}
                onSelect={() => run('selectLayer')(layer.id)} onVisible={() => run('updateLayer')({ visible: !layer.visible }, layer.id)} onLock={() => run('updateLayer')({ locked: !layer.locked }, layer.id)} />)}</div>
            </div>
          })}
          {selectedLayer && <>
            <Field label="Layer name"><input type="text" maxLength={100} value={selectedLayer.name} disabled={!editable} onChange={(event) => run('updateLayer')({ name: event.target.value })} /></Field>
            <div className="mockup__row"><button type="button" className="button button--quiet" disabled={!editable} onClick={() => run('duplicateLayer')()}>Duplicate</button><button type="button" className="button button--quiet" disabled={!editable} onClick={() => run('moveLayer')(-1)}>Move down</button><button type="button" className="button button--quiet" disabled={!editable} onClick={() => run('moveLayer')(1)}>Move up</button><button type="button" className="button button--quiet" disabled={!editable} onClick={() => run('removeLayer')()}>Remove layer</button></div>
            {selectedLayer.unplaced && <div className="mockup__warning"><strong>Original placement preserved</strong><p>Stored artwork: {selectedLayer.placement.width.toFixed(2)} × {(selectedLayer.placement.width / (selectedLayer.aspect || 1)).toFixed(2)} m.</p><p>{selectedLayer.unplacedReason} Restore that configuration to recover it automatically, or place it on a chosen surface.</p><label className="field"><span className="field__label">New surface</span><Select aria-label="New surface" value={Object.hasOwn(areas, remapArea) ? remapArea : 'left'} onChange={setRemapArea} options={Object.entries(areas).map(([value, area]) => ({ value, label: area.label }))} /></label><button type="button" className="button" disabled={!editable || selectedLayer.locked} onClick={() => run('remapLayer')(selectedLayer.id, Object.hasOwn(areas, remapArea) ? remapArea : 'left')}>Place on selected surface</button></div>}
          </>}
        </section>
        {selectedLayer && !selectedLayer.unplaced && <fieldset className="vehicles__fieldset" disabled={!layerEditable}>
        <section>
          <h2>{drawn ? 'Placement' : 'Selected artwork'}</h2>
          {kind === 'fleet' && <p className="field__hint">Fleet combines the logo with optional supporting text and a website.</p>}
          {!drawn && <Segmented label="Logo" value={kind ?? 'fleet'} onChange={chooseKind} options={kindOptions} />}
          {kind === 'unit' && <Field label="Unit number">
            <input type="text" maxLength={20} value={project.artwork.tagline} onChange={event => studio.current?.setArtwork({ tagline: event.target.value }, { live: true })} onBlur={commit} />
          </Field>}
          {(kind === 'logo' || kind === 'fleet' || kind === 'unit') && logos.length > 0 && (
            <Field label={kind === 'unit' ? 'Match logo colour' : 'Logo'}>
              <Select value={project?.artwork.logo} options={logoOptions} onChange={(logo) => studio.current?.setArtwork({ logo })} />
            </Field>
          )}
          {kind === 'fleet' && <>
            <Field label="Supporting line">
              <input type="text" maxLength={100} value={project.artwork.tagline} onChange={(event) => studio.current?.setArtwork({ tagline: event.target.value }, { live: true })} onBlur={commit} />
            </Field>
            <Field label="Website">
              <input type="text" maxLength={80} spellCheck={false} placeholder="example.com" value={project.artwork.website} onChange={(event) => studio.current?.setArtwork({ website: event.target.value }, { live: true })} onBlur={commit} />
            </Field>
          </>}
          {kind === 'upload' && <button type="button" className="button button--quiet mockup__wide" onClick={() => uploadInput.current?.click()}>{project?.artwork.upload ? 'Replace uploaded logo…' : 'Upload a logo…'}</button>}
          <input ref={uploadInput} type="file" hidden accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg" onChange={fileChosen((file) => studio.current?.upload(file))} />
          {kind === 'upload' && project.artwork.upload && <p className="field__hint">{project.artwork.upload.name}</p>}
          {kind === 'file' && letteringFiles.length > 1 && (
            <Field label="Design">
              <Select value={project.artwork.file} options={letteringFiles.map((path) => ({ value: path, label: path.split('/').pop() }))} onChange={(file) => studio.current?.setArtwork({ file })} />
            </Field>
          )}

          {kind !== 'none' && project && !selectedLayer?.unplaced && <>
            <span className="field__label">Where</span>
            <div className="vehicles__grid2"><Segmented label="Body area" value={project.area} onChange={run('selectArea')} options={Object.entries(areas).map(([value, area]) => ({ value, label: area.label }))} /></div>
            <p className="field__hint">Select a panel here or on the vehicle to edit its artwork. An empty panel gets a copy.</p>
            <Field label="Move this layer to">
              <Select value={project.area} aria-label="Move this layer to" disabled={!layerEditable}
                options={Object.entries(areas).map(([value, area]) => ({ value, label: area.label }))}
                onChange={(area) => run('remapLayer')(selectedLayer.id, area)} />
            </Field>
            {placement && areas[project.area] && <>
              <Range label="Width" value={placement.width} shown={`${placement.width.toFixed(2)} m`} min={Math.min(0.15, placement.width)} max={areas[project.area].width} step="0.01" disabled={!editable}
                onLive={(width) => run('setPlacement')({ width }, { live: true })} onCommit={commit} />
              <Range label="Rotation" value={placement.rotation} shown={`${Math.round(placement.rotation)}°`} min="-180" max="180" step="1" disabled={!editable}
                onLive={(rotation) => run('setPlacement')({ rotation }, { live: true })} onCommit={commit} />
              <div className="mockup__grid2">
                {[['u', 'Across'], ['v', 'Up']].map(([key, label]) => (
                  <ExactValue key={key} label={label} unit="m" min={-100} max={100} value={placement[key]} onChange={value => run('setPlacement')({ [key]: value })} />
                ))}
              </div>
              <div className="mockup__grid2">
                <ExactValue label="Exact width" unit="mm" min={1} max={areas[project.area].width*1000} step={1} value={placement.width*1000} onChange={width => run('setPlacement')({ width: width/1000 })}/>
                <ExactValue label="Exact rotation" unit="°" min={-180} max={180} step={.1} value={placement.rotation} onChange={rotation => run('setPlacement')({rotation})}/>
              </div>
              <p className="field__hint">{placement.width.toFixed(2)} × {(placement.width / (snap?.aspect || 1)).toFixed(2)} m on a vehicle shown {lengthOf(project.model)} m long: a visual mockup, not a measurement for cutting vinyl.</p>
              <div className="mockup__row">
                <button type="button" className="button button--quiet" onClick={run('centre')} disabled={!editable}>Centre</button>
                <button type="button" className="button button--quiet" onClick={run('fit')} disabled={!editable}>Fit to area</button>
                <button type="button" className="button button--quiet" onClick={run('resetArea')} disabled={!editable}>Reset</button>
              </div>
              {areas[OPPOSITE[project.area]] && <button type="button" className="button button--quiet mockup__wide" onClick={run('copyToOtherSide')} disabled={!editable}>
                Copy to {areas[OPPOSITE[project.area]].label.toLowerCase()}
              </button>}
            </>}
          </>}
        </section>
        </fieldset>}
        </div>

        <div role="tabpanel" id="vehicle-panel-review" aria-labelledby="vehicle-tab-review" hidden={panel !== 'review'}>
        {province && <section className="fleet-downloads">
          <h2>BC fleet examples</h2>
          <p className="field__hint">Original examples from the 1977 manual. Use the design handoff below for your edits.</p>
          <div>
            <a href={fleetDownloads+'bc-province-1977-fleet.zip'} download>BC brand pack</a>
            <a href={fleetDownloads+'BC-C10-panels.html'} download>Offline studio</a>
            <a href={fleetDownloads+'BC-C10-panels.zip'} download>12 models and 33 views</a>
          </div>
          <h3>G17 pickup</h3>
          <div>
            <a href={fleetDownloads+'C10-comparison.pdf'} download>Comparison PDF</a>
            <a href={fleetDownloads+'G17-pickup.json'} download>Project JSON</a>
            <a href={fleetDownloads+'g17-pickup.glb'} download>Marked GLB</a>
            <a href={fleetDownloads+'G17-pickup-camera.svg'} download>Camera SVG</a>
            <a href={fleetDownloads+'G17-rear.svg'} download>Rear SVG</a>
          </div>
        </section>}
        <VehicleGuideForm key={project?.model + ':' + projectsResetKey} brand={brand} studio={studio} saveBrand={saveBrand} initialId={projectsResetKey === 0 && project?.model === example?.design?.model ? example?.design?.id : project?.livery} disabled={!editable} openGuides={openGuides}/>
        <MockupProjects brandId={brand.id} kind="vehicle" project={project && { ...project, camera: snap.camera }} disabled={!editable} resetKey={projectsResetKey} defaultName={`${brand.name} vehicle`} onOpen={(next) => studio.current?.applyProject(next, 'Saved project opened.')} onStatus={(text, error) => setMessage({ text, error })} />
        <fieldset className="vehicles__fieldset" disabled={!editable}>
        <section><h2>Design handoff</h2>
          {project && <ReviewSummary layers={project.layers} unplaced={project.layers.filter((layer) => layer.unplaced)} onArtwork={reviewUnplaced}
            details={[['Vehicle', vehicleModel(project.model).label], ['Configuration', configurationSummary(project.model, project.configuration)],
              ['Paint', project.paint.toUpperCase()], ['Wrap', wrap?.coverage !== 'none' && COVERAGE_OPTIONS.find((option) => option.value === wrap?.coverage)?.label],
              ['Background', backgroundLabel(project.backdrop)], ['Model', [vehicleModel(project.model).creator, vehicleModel(project.model).licence ?? 'reference study'].filter(Boolean).join(' · ')]]} />}
          {snap?.projection === 'perspective' && <>
            <h3>Current camera</h3>
            <button type="button" className="button button--quiet" onClick={() => setDrawing('camera')}>Preview current view as SVG</button>
          </>}
          <h3>Flat drawing</h3>
          <p className="field__hint">All five elevations or a single view, with the body and markings as editable vector paths.{isArticulated(project?.model) && wrap?.coverage !== 'none' && ' The trailer in perspective is drawn when Wrap coverage is None.'}</p>
          <button type="button" className="button" disabled={!editable || vector === true} onClick={() => chooseProjection('vector')}>Open the vector drawing</button>
          <h3>Print panels</h3>
          <p className="field__hint">The wrap and marks cut to the width of the film, numbered on the vehicle, with an estimate of the film and room to sign.</p>
          <button type="button" className="button button--quiet" onClick={() => setDrawing('panels')}>Plan print panels</button>
          {snap?.model?.fidelity === 'reference' && <>
            <h3>3D model</h3>
            <p className="field__hint">The GLB includes paint and visible artwork as textures. Save the mockup separately to edit placements in Brandkit.</p>
            <button type="button" className="button button--quiet" onClick={exportModel} disabled={!editable || savingModel}>{savingModel ? 'Preparing model…' : 'Download GLB'}</button>
          </>}
          <h3>Rendered review sheet</h3>
          <p className="field__hint">Four rendered PNG views and layer dimensions in millimetres. {overhead ? 'The view from above shows the top artwork.' : 'Choose 2D views to include the front instead of the perspective view.'}</p><button type="button" className="button" disabled={!editable} onClick={exportReview}>{reviewBusy ? 'Rendering review sheet…' : 'Export review sheet'}</button><p className="field__hint">This is a visual approval aid. Production templates and actual vehicle dimensions still need to be checked.</p></section>
        </fieldset>
        </div>
      </aside>
      <PictureTracer brand={brand} onUse={(drawing) => addDrawing({ drawing })} useLabel="Add to the vehicle">{(choose) => { choosePicture.current = choose; return null }}</PictureTracer>
    </div>
  )
}
