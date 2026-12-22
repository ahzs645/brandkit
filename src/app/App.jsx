// brandkit's app: pick or open a brand, look through it, fill in its templates, read its guide,
// and download the whole kit. Everything is made in the browser from the brand's definition.

import { manualsOf } from './brand-manuals.js'
import { studyForTemplate, pickupExample } from '../mockups/province-fleet.js'
import { hasProvinceFleet } from '../engine/workspace-sections.js'
import { startTransition, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useOptimistic, useRef, useState } from 'react'
import { loadBrandFonts } from '../fonts/provider.js'
import { STARTER_FONTS } from '../engine/starter.js'
import { validateBrand } from '../engine/brand.js'
import { approvedOnly, revisionsOf, withRevision } from '../engine/revisions.js'
import { TemplateStudio } from '../studio/TemplateStudio.jsx'
import { openVehiclesOf } from '../mockups/brand-vehicles.js'
import { BUILT_IN, BUILT_IN_INDEX, blobSource, builtInName, menuLogoUrl, forgetBrand, librarySource, loadBuiltIn, openBrandFile, saveBrand, savedBrands, withBrandAssets } from './brands.js'
import { fetchPack, installArchive, installedPacks, openInstalled, readPackUrl, removePack, updatesFrom } from './pack-store.js'
import { addCatalog, devSession, fetchCatalogs, siteCatalogs } from './catalog.js'
import { isBundle } from '../pack/format.js'
import { registerPackPages } from './pack-pages.js'
import { useBrandDrop } from './drop.js'
import { createPrinterPackage, importPrinterPackage } from '../printer/package.js'
import { download } from '../export/render.js'
import { Overview } from './views/Overview.jsx'
import { Revisions } from './views/Revisions.jsx'
import { TemplateElements } from './views/TemplateElements.jsx'
import { Logos } from './views/Logos.jsx'
import { Kit } from './views/Kit.jsx'
import { Motion } from './views/Motion.jsx'
import { Colour } from './views/Colour.jsx'
import { TypographyView } from './views/Typography.jsx'
import { motionUrl, viewOrOverview } from './motion.js'
import { hasMaps } from '../engine/maps.js'
import { hasDepartments } from './affiliation.js'
import { patternLibrary } from '../engine/pattern-catalog.js'
import { workspaceEnabled } from './sections.js'
import { imageryOf } from '../engine/guidelines.js'
import { loadExtension } from '../extensions/index.js'
import { BrandEditor } from './views/BrandEditor.jsx'
import { NewBrand } from './views/NewBrand.jsx'
import { ManualSources } from './views/Sources.jsx'
import { BrandLogo, CopyStatus, MenuLogo, Segmented } from './ui.jsx'
import './views/setup.css'
import { later } from '../ui/draw-queue.js'
import { Loading } from '../ui/Loading.jsx'
import { SectionError } from './SectionError.jsx'
import { prepare, section } from './sections-loader.js'
import { SectionDirectory } from './SectionDirectory.jsx'
import { BrandMenu, MoreMenu } from './BrandMenu.jsx'
import { isSharedView, Shared, SHARED_VIEWS, ShareDialog, SharedMark } from './share.jsx'

// Sections outside the first download, fetched when they are opened, or a moment before: when a
// pointer or the keyboard reaches their tab (see ./sections-loader.js).
const Setup = section('setup', () => import('./views/Setup.jsx'), 'Setup')
// The guide pulls in the manual viewer; the manual library pulls in 156 pages' worth of data.
const Guide = section('guide', () => import('./views/Guide.jsx'), 'Guide')
const BrandRules = section('rules', () => import('./views/BrandRules.jsx'), 'BrandRules')
const Manuals = section('manuals', () => import('./views/Manuals.jsx'), 'Manuals')
const TemplatePrinter = section('printer', () => import('./views/TemplatePrinter.jsx'), 'TemplatePrinter')
const Documents = section('documents', () => import('./views/Documents.jsx'), 'Documents')
// A client pack: this brand as the client, another (First Form) as the provider.
const ClientPack = section('pack', () => import('./views/ClientPack.jsx'), 'ClientPack')
const Patterns = section('patterns', () => import('./views/Patterns.jsx'), 'Patterns')
const Products = section('products', () => import('./views/Products.jsx'), 'Products')
const Web = section('web', () => import('./views/Web.jsx'), 'Web')
const Organization = section('organization', () => import('./views/Organization.jsx'), 'Organization')
const BrandLibrary = section('brands', () => import('./views/BrandLibrary.jsx'), 'BrandLibrary')
// Three.js and the vehicle models load only when the tab opens.
const Vehicles = section('vehicles', () => import('./views/Vehicles.jsx'), 'Vehicles')
const Clothing = section('clothing', () => import('./views/Clothing.jsx'), 'Clothing')
const Devices = section('devices', () => import('./views/Devices.jsx'), 'Devices')
const Maps = section('maps', () => import('./views/Maps.jsx'), 'Maps')
const Imagery = section('imagery', () => import('./views/Imagery.jsx'), 'Imagery')

const VIEWS = [
  { id: 'overview', label: 'Overview' },
  // Proposed revisions of the identity, beside the approved one.
  { id: 'revisions', label: 'Revisions' },
  { id: 'logos', label: 'Logos' },
  // A product family (brand.products): named products under the unchanged parent logo.
  { id: 'products', label: 'Products' },
  { id: 'colour', label: 'Colour' },
  // Every face, its weights and the fluid type scale (brand.typeScale).
  { id: 'typography', label: 'Typography' },
  { id: 'organization', label: 'Departments' },
  { id: 'patterns', label: 'Patterns' },
  { id: 'imagery', label: 'Imagery' },
  // What the brand book says beyond the artwork: voice, spacing, partners, grids (brand.guidance).
  { id: 'rules', label: 'Brand rules' },
  { id: 'templates', label: 'Templates' },
  // Documents holds the client pack too: `pack` is its second part, kept as a view of its own so a
  // link to it still opens there, and shown under the Documents tab.
  { id: 'documents', label: 'Documents' },
  { id: 'pack', label: 'Client pack', within: 'documents' },
  { id: 'web', label: 'Web' },
  // How the brand's maps look: basemap themes, overlays, markers and ramps (brand.maps).
  { id: 'maps', label: 'Maps' },
  // The brand's artwork placed on a car in 3D.
  { id: 'vehicles', label: 'Vehicles' },
  { id: 'clothing', label: 'Clothing' },
  // The brand's screens in device frames: phones, tablets, laptops, monitors, windows.
  { id: 'devices', label: 'Devices' },
  { id: 'printer', label: 'Template Printer' },
  // A brand extension's own tab (UNBC's door signs), named by the extension.
  { id: 'extension', label: 'Extension' },
  // The brand's own guide pages and logo sheets, and its whole guide set in a layout of choice
  // (brand.guidebook): one section, whose `?book=` says which is open.
  { id: 'guide', label: 'Guide' },
  { id: 'motion', label: 'Motion' },
  { id: 'kit', label: 'Download kit' }
]
// The workshop's views, in the masthead's ⋯ menu rather than the tabs.
const OTHER_VIEWS = [{ id: 'brands', label: 'Brands' }, { id: 'brand', label: 'Edit brand' }, { id: 'setup', label: 'Setup' }, { id: 'new', label: 'New brand' }, { id: 'manuals', label: 'Manual library' }]
const ALL_VIEWS = [...VIEWS, ...OTHER_VIEWS].map((view) => view.id)

// Views with a visible title of their own, which need no other.
const SELF_TITLED = ['setup']

// A shared link (see ./share.jsx) is read once, on arrival, and kept in the address from then on.
const SHARED = isSharedView()
const TABS = SHARED ? VIEWS.filter((view) => SHARED_VIEWS.includes(view.id)) : VIEWS
const OPEN_VIEWS = SHARED ? SHARED_VIEWS : ALL_VIEWS

/**
 * Whether a brand has anything for a view: a tab for a brand with nothing in it is not shown, and
 * arriving on one goes to the overview. `extensionView` is undefined while the brand's extension
 * loads, so nothing is decided about its tab until then.
 */
const hasPatterns = (brand) => { try { return patternLibrary(brand).patterns.length > 0 } catch { return false } }
// Until the brand arrives only the tabs every brand has are shown, so the row does not fill with
// tabs the brand turns out not to have and then lose them.
const ALWAYS = ['overview', 'logos', 'colour', 'kit']
const PRIMARY = [...ALWAYS, 'typography', 'templates', 'guide', 'vehicles', 'clothing', 'devices']
const offers = (view, { brand, motionLink, extensionView, hasProvider, shared = SHARED }) => {
  if (!brand) return ALWAYS.includes(view)
  switch (view) {
    case 'motion': return Boolean(motionLink)
    case 'organization': return hasDepartments(brand)
    case 'patterns': return hasPatterns(brand)
    case 'revisions': return Boolean(brand.revisions?.length)
    case 'templates': return Boolean(brand.templates?.length)
    case 'pack': return !shared && hasProvider && workspaceEnabled(brand, 'documents')
    case 'products':
    case 'web':
    case 'documents':
    case 'devices':
    case 'vehicles':
    case 'clothing': return workspaceEnabled(brand, view, shared)
    // A guidebook can be made for any brand; a shared view shows one the brand has settled on.
    case 'guide': return brand.workspaceSections?.guide !== false && (!shared || Boolean(brand.guidebook) || workspaceEnabled(brand, 'guide', shared))
    // The printer is for card designs: a brand with a printer package (a card set up) has it.
    case 'printer': return Boolean(brand.printer?.packages?.length)
    case 'extension': return extensionView !== null
    // Like the brand site's Imagery section: shown when the brand says how it uses pictures.
    case 'imagery': return imageryOf(brand).given
    // A shared view shows only what the brand has settled on.
    case 'rules': return !shared || Object.keys(brand.guidance ?? {}).length > 0
    case 'typography': return Object.keys(brand.fonts ?? {}).length > 0
    case 'maps': return hasMaps(brand)
    default: return true
  }
}

// The tab takes the brand's own word for its units: the Province has ministries.
const unitsLabel = (brand) => {
  const word = brand?.departments?.label ?? 'Department'
  return /[^aeiou]y$/.test(word) ? `${word.slice(0, -1)}ies` : `${word}s`
}
const params = () => new URLSearchParams(globalThis.location?.search ?? '')
/** The place the address names. The guidebook had a section of its own before it joined Guide. */
const arrive = () => {
  if (params().get('view') === 'guidebook') {
    const url = new URL(globalThis.location.href)
    url.searchParams.set('view', 'guide')
    url.searchParams.set('book', 'guidebook')
    globalThis.history.replaceState(null, '', url)
  }
  const view = params().get('view')
  return OPEN_VIEWS.includes(view) ? view : 'overview'
}
const megabytes = (bytes) => `${(bytes / 1024 / 1024).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`
const svgDataUrl = (svg) => (svg ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}` : null)

const writeUrl = (changes, { keep = [] } = {}) => {
  const url = new URL(globalThis.location.href)
  // A shared link that names its pack (?url=) keeps naming it, so a reload works without storage.
  for (const key of [...url.searchParams.keys()]) if (!['brand', 'view', 'revision', 'share', ...(SHARED ? ['url'] : []), ...keep].includes(key)) url.searchParams.delete(key)
  for (const [key, value] of Object.entries(changes)) {
    if (value) url.searchParams.set(key, value)
    else url.searchParams.delete(key)
  }
  globalThis.history.replaceState(null, '', url)
}

/** @font-face rules for a brand's web fonts, so specimens and live text use the real faces. */
const useWebFonts = (brand, source) => {
  useEffect(() => {
    if (!brand || !source) return undefined
    const seen = new Set()
    const rules = Object.values(brand.fonts ?? {}).map((face) => {
      const file = face.web ?? face.file
      const url = file && source.url(file)
      if (!url || seen.has(`${face.family}-${face.weight}-${face.style}`)) return ''
      seen.add(`${face.family}-${face.weight}-${face.style}`)
      const quoted = (value) => JSON.stringify(String(value)).replaceAll('<', '\\3c ')
      const weight = Number.isFinite(Number(face.weight)) ? Number(face.weight) : 400
      const style = ['normal', 'italic', 'oblique'].includes(face.style) ? face.style : 'normal'
      return `@font-face{font-family:${quoted(face.family)};src:url(${quoted(url)});font-weight:${weight};font-style:${style};font-display:swap}`
    }).join('\n')
    const style = document.createElement('style')
    style.dataset.brandFonts = brand.id
    style.textContent = rules
    document.head.appendChild(style)
    return () => style.remove()
  }, [brand?.id, brand?.fonts, source])
}

/** The tabs. The pressed one is marked at once, while its section is still being made ready. */
const SectionTabs = ({ entries, active, go }) => {
  const [marked, mark] = useOptimistic(active)
  return entries.map(({ id, label }) => <button key={id} type="button" aria-current={marked === id ? 'page' : undefined}
    onPointerEnter={() => prepare(id)} onPointerDown={() => prepare(id)} onFocus={() => prepare(id)}
    onClick={() => startTransition(() => { mark(id); go(id) })}>{label}</button>)
}

export const App = () => {
  const [inspection, setInspection] = useState(null)
  const [requestedStudy, setRequestedStudy] = useState(null)
  const [view, setView] = useState(arrive)
  // A proposed revision, shown everywhere in place of the approved identity while it is chosen.
  const [revisionId, setRevisionId] = useState(() => (SHARED ? null : params().get('revision')))
  const [opened, setOpened] = useState({})
  const [saved, setSaved] = useState(savedBrands)
  // Brands installed in this browser from packs (./pack-store.js), and those catalogs offer.
  const [installed, setInstalled] = useState([])
  const [catalog, setCatalog] = useState({ catalogs: [], brands: new Map(), loading: true })
  const [progress, setProgress] = useState(null)
  const catalogReady = useRef(null)
  const [current, setCurrent] = useState(null)
  const [fonts, setFonts] = useState(null)
  const [libraryFonts, setLibraryFonts] = useState(null)
  const [error, setError] = useState(null)
  const [sharing, setSharing] = useState(false)
  const [printerSession, setPrinterSession] = useState(null)
  const fileInput = useRef(null)
  const masthead = useRef(null)
  const tabs = useRef(null)
  // Everything sticky sits under the masthead, whose height changes with the brand's logo, the
  // window's width and wrapping: it is measured, not assumed.
  useEffect(() => {
    const element = masthead.current
    if (!element || typeof ResizeObserver === 'undefined') return undefined
    // On a phone only the tabs stay: the row above them scrolls away, and --masthead-h is what stays.
    const phone = globalThis.matchMedia?.('(max-width: 600px)')
    const measure = () => {
      const height = Math.ceil(element.getBoundingClientRect().height)
      const away = phone?.matches ? (tabs.current?.offsetTop ?? 0) : 0
      document.documentElement.style.setProperty('--masthead-away', `${away}px`)
      document.documentElement.style.setProperty('--masthead-h', `${height - away}px`)
    }
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    phone?.addEventListener('change', measure)
    return () => { observer.disconnect(); phone?.removeEventListener('change', measure) }
  }, [])

  const refreshInstalled = useCallback(async () => {
    const list = await installedPacks()
    setInstalled(list)
    return list
  }, [])
  const refreshCatalog = useCallback(() => {
    const promise = fetchCatalogs().then((result) => { setCatalog({ ...result, loading: false }); return result })
    catalogReady.current = promise
    return promise
  }, [])
  useEffect(() => { refreshInstalled() }, [refreshInstalled])
  if (!catalogReady.current) {
    // A link can name a catalog to add (?catalog=); it is remembered from then on.
    const asked = params().get('catalog')
    if (asked) addCatalog(asked)
    refreshCatalog()
  }

  const installedIds = installed.map((record) => record.id)
  const offered = [...catalog.brands.values()].filter((entry) => !BUILT_IN.includes(entry.id) && !installedIds.includes(entry.id))
  // A `brandkit dev` session lists only the brands it serves (and the one open), nothing else here.
  const brandIds = devSession()
    ? [...new Set([...catalog.brands.keys(), ...(current?.brand?.id ? [current.brand.id] : [])])]
    : [...new Set([...BUILT_IN, ...installedIds, ...Object.keys(saved), ...Object.keys(opened), ...offered.map((entry) => entry.id)])]
  const brandName = (id) => BUILT_IN.includes(id) ? builtInName(id) : installed.find((entry) => entry.id === id)?.name ?? saved[id]?.name ?? opened[id]?.brand?.name ?? catalog.brands.get(id)?.name ?? id

  /** Downloads a pack and keeps it in this browser, showing progress; returns its record. */
  const downloadPack = useCallback(async ({ url, name, catalog: from, etag }) => {
    setProgress({ name: name ?? 'brand', received: 0, total: null })
    try {
      const fetched = await fetchPack(url, { etag, onProgress: (received, total) => setProgress({ name: name ?? 'brand', received, total }) })
      if (fetched.notModified) return null
      setProgress({ name: name ?? 'brand', received: fetched.bytes.byteLength, total: fetched.bytes.byteLength, storing: true })
      // A bundle adds several brands; the one asked for (?brand=) or else its first is opened.
      const records = await installArchive(fetched.bytes, { url, catalog: from, etag: fetched.etag }, { refuse: BUILT_IN })
      await refreshInstalled()
      const wanted = params().get('brand')
      return records.find((record) => record.id === wanted) ?? records[0]
    } finally {
      setProgress(null)
    }
  }, [refreshInstalled])

  /** A catalog brand whose pack differs from the copy installed here, when that copy came from it. */
  const updateFor = (record) => {
    const entry = catalog.brands.get(record.id)
    return entry?.sha256 && record.packHash !== entry.sha256 && updatesFrom(record, entry) ? entry : null
  }

  /** Finds a brand wherever it is: opened, installed, saved, built in, or in a catalog (installed on the way). */
  const loadBrand = useCallback(async (id, { notices = [] } = {}) => {
    if (opened[id]) return { ...opened[id], brand: structuredClone(opened[id].brand) }
    let pack = await openInstalled(id).catch(() => null)
    // Its pages are given real addresses by the pack worker; wait (briefly) for it the first time.
    if (pack || !BUILT_IN.includes(id)) await registerPackPages()
    // A brand that is already here does not wait long on the catalogs (they only say whether it
    // has an update); one that is not has to, since a catalog is the only place it can come from.
    const here = Boolean(pack || saved[id] || BUILT_IN.includes(id))
    const catalogs = catalogReady.current ?? Promise.resolve({ brands: new Map() })
    const ready = here ? await Promise.race([catalogs, new Promise((resolve) => setTimeout(resolve, 2500, null))]) : await catalogs
    const entry = ready?.brands.get(id)
    if (pack && entry?.sha256 && pack.record.packHash !== entry.sha256 && updatesFrom(pack.record, entry)) {
      // The catalog has a newer pack: fetch it now, and keep the copy here if that fails.
      try {
        await downloadPack({ url: entry.url, name: entry.name, catalog: entry.catalog })
        pack = await openInstalled(id)
      } catch (problem) { notices.push(`Showing the copy of ${pack.record.name} kept in this browser: the update could not be downloaded (${problem.message}).`) }
    }
    if (pack) {
      const definition = saved[id] ? structuredClone(saved[id]) : pack.brand
      return { brand: definition, source: blobSource(pack.files, pack.library, pack.record.name, { id }), pack: pack.record }
    }
    if (saved[id]) return { brand: structuredClone(saved[id]), source: librarySource() }
    if (BUILT_IN.includes(id)) return loadBuiltIn(id)
    if (entry) {
      await downloadPack({ url: entry.url, name: entry.name, catalog: entry.catalog })
      const fresh = await openInstalled(id)
      if (fresh) return { brand: fresh.brand, source: blobSource(fresh.files, fresh.library, fresh.record.name, { id }), pack: fresh.record }
    }
    return null
  }, [opened, saved, downloadPack])

  const select = useCallback(async (id, { keepView = false } = {}) => {
    setError(null)
    setInspection(null)
    if (!keepView) setRevisionId(null)
    try {
      const notices = []
      let next = await loadBrand(id, { notices })
      if (!next) {
        if (SHARED) throw new Error(`This link is for a brand that isn’t on this site${id ? ` (${id})` : ''}. Ask whoever sent it for a new one.`)
        if (id && id !== BUILT_IN[0]) notices.push(`${id} isn’t built in, kept in this browser, or offered by a catalog here.`)
        next = await loadBuiltIn(BUILT_IN[0])
      }
      setCurrent({ ...next, original: structuredClone(next.brand) })
      if (notices.length) setError(notices.join(' '))
      // On arrival the address may point into a guide or manual; a later switch of brand starts fresh.
      // A shared link drops anything it does not offer (a revision, a view of the workshop).
      writeUrl({ brand: next.brand.id, ...(SHARED && { revision: null, view: view === 'overview' ? null : view }) }, { keep: keepView ? ['book', 'page', 'guide', 'template', 'signature', 'study', 'pattern', 'connected', 'builder', 'section', 'find', 'product', 'topic'] : [] })
      if (!SHARED) try { localStorage.setItem('brandkit:last', next.brand.id) } catch { /* fine */ }
    } catch (problem) {
      setError(problem.message)
    }
    // `view` only matters on arrival, for a shared link.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadBrand])

  useEffect(() => {
    (async () => {
      // A link to a pack (?url=…zip): download it, keep it, and open it. A revisit with the same
      // link opens the copy kept here, after asking the host whether it has changed.
      const packUrl = readPackUrl()
      if (packUrl) {
        // A bundle's brands all share its address; prefer the one the link names.
        const fromLink = (await installedPacks()).filter((record) => record.url === packUrl)
        const kept = fromLink.find((record) => record.id === params().get('brand')) ?? fromLink[0]
        try {
          const record = await downloadPack({ url: packUrl, name: kept?.name, etag: kept?.etag })
          const id = record?.id ?? kept?.id
          if (!SHARED) { const url = new URL(globalThis.location.href); url.searchParams.delete('url'); globalThis.history.replaceState(null, '', url) }
          if (id) { await select(id, { keepView: true }); return }
        } catch (problem) {
          if (kept) { await select(kept.id, { keepView: true }); setError(`Showing the copy of ${kept.name} kept in this browser: ${problem.message}`); return }
          setError(problem.message)
          if (SHARED) return
        }
      }
      const wanted = params().get('brand') ?? (SHARED ? null : (() => { try { return localStorage.getItem('brandkit:last') } catch { return null } })())
      await select(wanted || BUILT_IN[0], { keepView: true })
    })()
    // Once, on arrival.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Removes a brand kept in this browser (its pack and any saved edits). */
  const forget = async (id) => {
    if (installedIds.includes(id)) await removePack(id)
    if (saved[id]) forgetBrand(id)
    setSaved(savedBrands())
    setOpened(({ [id]: _gone, ...rest }) => rest)
    await refreshInstalled()
    if (current?.brand?.id === id) select(BUILT_IN[0])
  }

  /** Every brand the manual library can link to, with the manual pages it is built from. */
  const brandIndex = useMemo(() => {
    const index = new Map(BUILT_IN_INDEX.map((entry) => [entry.id, entry]))
    for (const record of installed) if (record.pages && !index.has(record.id)) index.set(record.id, { id: record.id, name: record.name, pages: record.pages })
    for (const entry of catalog.brands.values()) if (entry.pages && !index.has(entry.id)) index.set(entry.id, { id: entry.id, name: entry.name, pages: entry.pages })
    return [...index.values()]
  }, [installed, catalog])

  /** Whether a link to a brand would open it for someone else, and the pack it should name. */
  const shareTarget = (id) => {
    if (BUILT_IN.includes(id)) return { shareable: true }
    const entry = catalog.brands.get(id)
    if (entry && siteCatalogs().includes(entry.catalog)) return { shareable: true }
    const url = installed.find((record) => record.id === id)?.url ?? entry?.url
    return url ? { shareable: true, packUrl: url } : { shareable: false }
  }

  // A shared view only ever has the approved identity, so nothing downstream can offer a revision.
  const base = useMemo(() => (SHARED ? approvedOnly(current?.brand) : current?.brand), [current?.brand])
  const revisions = revisionsOf(base)
  const activeRevision = revisions.some((entry) => entry.id === revisionId) ? revisionId : null
  const brand = useMemo(() => (base && activeRevision ? withRevision(base, activeRevision) : base), [base, activeRevision])
  const chooseRevision = (id) => {
    setInspection(null)
    setRevisionId(id || null)
    writeUrl({ revision: id || null }, { keep: ['view'] })
  }
  // The brand's own vehicles join brandkit's while it is open, before any view looks one up.
  useMemo(() => openVehiclesOf(brand), [brand])
  const source = useMemo(() => brand && current?.source ? withBrandAssets(brand, current.source) : current?.source, [brand?.assets, current?.source])
  const fontKey = brand ? JSON.stringify(brand.fonts) : ''
  useEffect(() => {
    if (!brand || !source) return undefined
    let live = true
    setFonts(null)
    loadBrandFonts(brand, source.read).then((provider) => { if (live) setFonts(provider) })
    return () => { live = false }
    // Reload only when the faces change, not on every edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [brand?.id, fontKey, source])
  useEffect(() => {
    if (view !== 'new' || libraryFonts) return
    loadBrandFonts({ fonts: STARTER_FONTS }, librarySource().read).then(setLibraryFonts)
  }, [view, libraryFonts])
  useWebFonts(brand, source)
  // The brand's extension, once loaded for this brand (null: it has none).
  const [extension, setExtension] = useState({ id: undefined, value: null })
  useEffect(() => {
    let live = true
    loadExtension(brand).then((value) => { if (live) setExtension({ id: brand?.extension ?? null, value }) }, () => { if (live) setExtension({ id: brand?.extension ?? null, value: null }) })
    return () => { live = false }
  }, [brand?.extension])
  const extensionView = extension.id === (brand?.extension ?? null) ? extension.value?.view ?? null : undefined
  const ExtensionView = useMemo(() => (extensionView ? lazy(extensionView.load) : null), [extensionView])

  // The section being left stays until the next one can be shown whole, so a switch never passes
  // through an empty page.
  const show = (next, inspected = null) => {
    startTransition(() => { setInspection(inspected); setView(next) })
    if (next === view) globalThis.scrollTo?.({ top: 0 })
  }
  const go = (next, options = {}, inspected) => {
    writeUrl({ view: next === 'overview' ? null : next, ...options })
    show(next, inspected)
  }
  // Guide is what most people open next, and the slowest to fetch of the sections they do.
  useEffect(() => (brand && !globalThis.navigator?.connection?.saveData ? later(() => prepare('guide')) : undefined), [Boolean(brand)])
  // A new section starts at its top.
  const last = useRef(view)
  useLayoutEffect(() => {
    if (last.current === view) return
    last.current = view
    globalThis.scrollTo?.({ top: 0 })
  }, [view])
  // Motion only exists for a brand (or a chosen revision) with a motion library: arriving on it, or
  // switching brand or revision while on it, without one goes to the overview.
  const motionLink = brand ? motionUrl(brand, source) : undefined
  // Keep the selected tab in view on rotation or resize without scrolling the page.
  useEffect(() => {
    const row = tabs.current?.querySelector('.tabs')
    const current = row?.querySelector('[aria-current="page"]')
    if (!current) return
    // Only fade edges with more sections beyond them. The active tab can
    // sit at either end of the strip on tablets.
    const edges = () => {
      row.toggleAttribute('data-more-left', row.scrollLeft > 1)
      row.toggleAttribute('data-more-right', row.scrollWidth - row.clientWidth - row.scrollLeft > 1)
    }
    const centre = () => {
      const tab = current.getBoundingClientRect()
      const bounds = row.getBoundingClientRect()
      row.scrollLeft += tab.left - bounds.left + (tab.width - bounds.width) / 2
      edges()
    }
    centre()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(centre)
    observer.observe(row)
    // The labels change width once the interface font has loaded.
    for (const tab of row.children) observer.observe(tab)
    row.addEventListener('scroll', edges, { passive: true })
    return () => { observer.disconnect(); row.removeEventListener('scroll', edges) }
    // motionLink: the Motion tab joins the row once the brand's motion library is known.
  }, [view, brand?.id, motionLink])
  const providers = brandIds.filter((id) => devSession() || !offered.some((entry) => entry.id === id))
  const hasProvider = providers.some((id) => id !== brand?.id)
  const available = useMemo(() => new Set(TABS.map((entry) => entry.id).filter((id) => offers(id, { brand, motionLink, extensionView, hasProvider }))), [brand, motionLink, extensionView, hasProvider])
  const entries = TABS.filter(({ id }) => available.has(id) && (id !== 'extension' || extensionView)).map((entry) => ({
    ...entry,
    label: entry.id === 'extension' ? extensionView.label : entry.id === 'organization' ? unitsLabel(brand) : entry.id === 'products' ? brand.products?.label ?? entry.label : entry.label
  }))
  useEffect(() => {
    if (brand && (viewOrOverview(view, motionLink) !== view || TABS.some((entry) => entry.id === view) && !available.has(view))) go('overview')
  }, [brand, motionLink, view, available])

  // Only a deliberate click starts an editable copy. Return to the exact page or filtered list.
  const inspecting = inspection?.brand === brand?.id && inspection?.target.view === view ? inspection : null
  const example = inspecting?.target.design || inspecting?.target.study ? inspecting.target : null
  const inspect = (target) => {
    if (!available.has(target.view)) return
    const origin = { view, ...Object.fromEntries(params()) }
    const label = view === 'setup' ? 'Guides' : view === 'manuals' ? 'Manual' : view === 'templates' ? 'Templates' : view === 'overview' ? 'Overview' : 'Brand guide'
    const key = { templates: 'template', patterns: 'pattern', products: 'product', logos: 'logo' }[target.view]
    go(target.view, key && target.id ? { [key]: target.id } : {}, { brand: brand.id, target, origin, label })
  }
  const openSetup = (section) => go('setup', { section })

  // Between a brand and its manuals: a template's source page, and back from a page to a template.
  // A manual action is consumed once. Revisiting a URL must never replace a draft.
  const openStudy = (model) => {
    startTransition(() => setRequestedStudy({ model, brand: brand.id }))
    go('vehicles')
  }
  useEffect(() => {
    if (view !== 'vehicles' || requestedStudy?.brand !== brand?.id) setRequestedStudy(null)
  }, [view, brand?.id, requestedStudy])
  const openManual = (book, page) => {
    writeUrl({ view: 'manuals', guide: book, page })
    show('manuals')
  }
  const openBuilt = (brandId, kind, id) => {
    const place = kind === 'template' ? { view: 'templates', template: id } : kind === 'signature' ? { view: 'logos', signature: id } : { view: 'guide', book: 'guide', page: id }
    writeUrl({ brand: brandId, ...place })
    show(place.view)
    if (brandId !== base?.id) select(brandId, { keepView: true })
  }

  const open = async (file) => {
    setError(null)
    try {
      // A bundle (several brands in one zip) adds every brand in it, then opens the first.
      if (/\.zip$/i.test(file.name) || /zip/i.test(file.type)) {
        const bytes = new Uint8Array(await file.arrayBuffer())
        if (isBundle(bytes)) {
          const records = await installArchive(bytes, {}, { refuse: BUILT_IN })
          await refreshInstalled()
          const ids = records.map((record) => record.id)
          setOpened((all) => Object.fromEntries(Object.entries(all).filter(([id]) => !ids.includes(id))))
          await select(ids[0])
          go('overview')
          return
        }
      }
      const result = await openBrandFile(file)
      const problems = validateBrand(result.brand)
      if (problems.length) throw new Error(`That brand.json has problems: ${problems.join(' ')}`)
      if (BUILT_IN.includes(result.brand.id)) throw new Error(`${result.brand.id} is built into brandkit; give the brand you are opening an id of its own.`)
      // A zip is kept in this browser, so the brand is still here after a reload; a brand.json on
      // its own (or a zip the browser will not store) is opened for this visit only.
      if (result.bytes) {
        try {
          await installArchive(result.bytes)
          await refreshInstalled()
          setOpened(({ [result.brand.id]: _replaced, ...rest }) => rest)
          await select(result.brand.id)
          go('overview')
          return
        } catch (problem) {
          setError(`${result.brand.name} is open, but could not be kept in this browser (${problem.message}); it will be gone after a reload.`)
        }
      }
      setOpened((all) => ({ ...all, [result.brand.id]: result }))
      setCurrent({ ...result, original: structuredClone(result.brand) })
      writeUrl({ brand: result.brand.id })
      go('overview')
    } catch (problem) {
      setError(problem.message)
    }
  }
  // A brand dragged onto the page opens as Open… opens it. Not in a shared view (it offers no
  // other brands), nor in Template Printer, whose zips are card packages rather than brands.
  const dragging = useBrandDrop({ enabled: !SHARED && view !== 'printer', onFile: open, onReject: setError })

  /** Adds a brand from a pack's address, as a ?url= link would. */
  const addFromUrl = async (url) => {
    const record = await downloadPack({ url })
    if (record) { await select(record.id); go('overview') }
  }

  const update = (next) => setCurrent((state) => ({ ...state, brand: next }))
  const printerPackage = (template, values) => {
    if (!values) try { values = JSON.parse(localStorage.getItem(`brandkit:fields:${brand.id}`) || '{}') } catch { values = {} }
    return createPrinterPackage({ brand, fonts, values }, template, { readAsset: source.read })
  }
  const printTemplate = async (template, values) => {
    const result = await printerPackage(template, values)
    setPrinterSession({ bytes: result.bytes, id: crypto.randomUUID() })
    go('printer')
  }
  const downloadPrinterPackage = async (template, values) => {
    const result = await printerPackage(template, values)
    download(result.bytes, `${brand.id}-${template.printer?.packageId ?? template.id}.zip`)
  }
  /** A package the printer saved (its bytes), or a ZIP chosen from disk, added to the brand's templates. */
  const importPrinterDesign = async (bytes) => {
    const imported = importPrinterPackage(base, bytes instanceof Blob ? await bytes.arrayBuffer() : bytes)
    saveBrand(imported.brand, { strict: true })
    update(imported.brand)
    setSaved(savedBrands())
    go('templates')
    writeUrl({ template: Object.values(imported.record.templates)[0] })
  }
  const save = () => {
    saveBrand(base)
    setSaved(savedBrands())
    setCurrent((state) => ({ ...state, original: structuredClone(state.brand) }))
  }
  /** Saves a changed definition (the Products editor's) as Save does an edit. */
  const saveWith = (next, options) => {
    saveBrand(next, options)
    setSaved(savedBrands())
    setCurrent((state) => ({ ...state, brand: next, original: structuredClone(next) }))
  }
  const saveSetup = SHARED || activeRevision ? null : (next) => saveWith(next, { strict: true })
  const create = (made) => {
    saveBrand(made)
    setSaved(savedBrands())
    setCurrent({ brand: made, source: librarySource(), original: structuredClone(made) })
    writeUrl({ brand: made.id })
    go('overview')
  }
  // Another organization's manuals are not this brand's: only a brand rebuilt from some lists them.
  const others = useMemo(() => OTHER_VIEWS.filter(({ id }) => id !== 'manuals' || manualsOf(base).length), [base])
  const directory = SHARED ? entries : [...entries, ...others, ...(view === 'manuals' && !others.some(({ id }) => id === view) ? OTHER_VIEWS.filter(({ id }) => id === view) : [])]
  const activeSection = entries.find((entry) => entry.id === view)?.within ?? view
  const primary = directory.filter((entry) => !entry.within && (PRIMARY.includes(entry.id) || entry.id === activeSection))
  // The page's own title, for the tab, bookmarks and history; views that head themselves keep theirs.
  const title = directory.find((entry) => entry.id === view)?.label ?? 'Overview'
  useEffect(() => {
    if (brand) document.title = `${title} · ${brand.name} · ${SHARED ? 'brand centre' : 'brandkit'}`
  }, [title, brand?.name])
  const changed = useMemo(() => base && current?.original && JSON.stringify(base) !== JSON.stringify(current.original), [base, current?.original])

  return (
    <Shared.Provider value={SHARED}>
    <div className={`app${SHARED ? ' app--shared' : ''}`}>
      <header ref={masthead} className="masthead">
        {SHARED ? (
          <div className="masthead__row">
            {brand ? <SharedMark brand={brand} fonts={fonts} /> : <span className="shared-mark" />}
            {brand && <span className="badge badge--approved" title="The approved identity">v{brand.displayVersion ?? brand.version}</span>}
          </div>
        ) : (
        <div className="masthead__row">
          {/* The brand being looked at stands where the app's name would; it opens the brand menu. */}
          <BrandMenu
            logo={brand ? <BrandLogo brand={brand} fonts={fonts} /> : <span className="brand-logo" />}
            current={brand?.id}
            brands={brandIds.map((id) => {
              const record = installed.find((entry) => entry.id === id)
              const entry = catalog.brands.get(id)
              const builtIn = BUILT_IN.includes(id)
              const name = brandName(id)
              const group = builtIn ? 'Built in' : record || saved[id] || opened[id] ? 'In this browser' : 'Available to add'
              const own = opened[id]?.brand ?? (builtIn || record ? null : saved[id])
              const logoUrl = builtIn ? menuLogoUrl(id) : record ? svgDataUrl(record.menuLogoSvg) : entry?.menuLogo ?? null
              const note = record && updateFor(record) ? 'update' : record ? null : saved[id] && !builtIn ? 'saved' : opened[id] ? 'opened' : entry?.bytes ? megabytes(entry.bytes) : null
              return { id, name, group, note, logo: <MenuLogo id={id} url={own ? null : logoUrl} brand={own} name={name} /> }
            })}
            // A `brandkit dev` session shows only its own brands: nothing to manage.
            onManage={devSession() ? undefined : () => go('brands')}
            onBrand={(id) => select(id)}
            revisions={base && revisions.length ? [{ id: '', label: `Approved v${base.displayVersion ?? base.version}`, note: 'approved' }, ...revisions.map((entry) => ({ id: entry.id, label: entry.title, note: `${entry.status ?? 'proposed'} v${entry.displayVersion ?? entry.version}` }))] : []}
            revision={activeRevision ?? ''}
            onRevision={chooseRevision}
            tag={activeRevision ? <span title={`Every view is showing ${brand.revision.title}, a ${brand.revision.status} revision, instead of the approved identity`}><span className="brand-menu__status">{brand.revision.status} </span>v{brand.displayVersion ?? brand.version}</span> : null}
          />
          {changed && <span className="badge" title="Edited since it was loaded">edited</span>}
          <div className="masthead__actions">
            <button type="button" className="button" disabled={!base} onClick={() => setSharing(true)}>Share</button>
            {/* The workshop's actions, one menu at every width: the brand stays the loudest thing here. */}
            <MoreMenu items={[
              { label: 'Open a brand…', onSelect: () => fileInput.current?.click() },
              ...others.map((entry) => ({ label: entry.label, current: view === entry.id, onSelect: () => go(entry.id) })),
              { label: 'GitHub', href: 'https://github.com/ahzs645/brandkit' },
              { label: 'brandkit home', href: import.meta.env.BASE_URL }
            ]} />
            <input ref={fileInput} type="file" accept=".json,.zip,application/json,application/zip" hidden onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ''; if (file) open(file) }} />
          </div>
        </div>
        )}
        {(!SHARED || brand) && <div ref={tabs} className="sections-row">
          <nav className="tabs" aria-label="Sections">
            <SectionTabs entries={primary} active={activeSection} go={go} />
          </nav>
          {brand && <SectionDirectory entries={directory} view={view} go={go} />}
        </div>}
      </header>
      {sharing && base && <ShareDialog starts={SHARED_VIEWS.filter((id) => offers(id, { brand: base, motionLink: motionUrl(base, source), shared: true }))} brand={base} {...shareTarget(base.id)} edited={changed} revision={brand?.revision} view={view} onClose={() => setSharing(false)} />}

      {dragging && <div className="drop-overlay" aria-hidden="true">
        <div className="drop-overlay__panel">
          <strong>Drop to add a brand</strong>
          <span>A brand pack, a zipped folder or a brand.json.</span>
        </div>
      </div>}
      {progress && <p className="notice notice--progress" role="status">
        {progress.storing ? `Keeping ${progress.name} in this browser…` : `Downloading ${progress.name}… ${megabytes(progress.received)}${progress.total ? ` of ${megabytes(progress.total)}` : ''}`}
        {progress.total && !progress.storing ? <progress value={progress.received} max={progress.total} /> : null}
      </p>}
      {error && <p className="notice notice--error" role="alert">{error}</p>}

      <CopyStatus />

      <main className="main">
        {inspecting && <div className="setup-return">
          <button type="button" className="button button--quiet" onClick={() => go(inspecting.origin.view, inspecting.origin)}>← Back to {inspecting.label}</button>
          <strong>{inspecting.target.label}</strong>
          {example && <span className="muted">Editing a copy. Save the mockup to keep your changes.</span>}
        </div>}
        {!brand ? !error && <Loading label="Opening the brand…" /> : (
          <SectionError view={view}>
          <Suspense fallback={<Loading label={`Opening ${title}…`} />}>
            {!SELF_TITLED.includes(view) && <h1 className="visually-hidden">{brand.name}: {title}</h1>}
            {view === 'overview' && <Overview key={brand.id} brand={brand} base={base} fonts={fonts} source={source} revision={activeRevision} onRevision={chooseRevision} openManual={openManual} go={go}
              openFleet={!SHARED && available.has('vehicles') && hasProvinceFleet(brand) ? () => inspect(pickupExample) : null} />}
            {view === 'revisions' && <Revisions key={brand.id} base={base} fonts={fonts} active={activeRevision} onRevision={chooseRevision} />}
            {view === 'colour' && <Colour brand={brand} onSave={saveSetup} />}
            {view === 'typography' && <TypographyView key={brand.id} brand={brand} source={source} />}
            {view === 'organization' && hasDepartments(brand) && <Organization key={brand.id} brand={brand} fonts={fonts} onDocuments={available.has('documents') && (() => go('documents'))} onTemplates={available.has('templates') && (() => go('templates'))} />}
            {view === 'logos' && <Logos trace={!SHARED} initialLogo={params().get('logo')} brand={brand} fonts={fonts} source={source} openManual={openManual} />}
            {view === 'products' && available.has('products') && <Products initialProduct={params().get('product')} key={`${brand.id}-${brand.revision?.id ?? ''}`} brand={brand} base={base} revision={activeRevision} fonts={fonts} editable={!SHARED} onSave={saveWith} />}
            {view === 'patterns' && <Patterns key={brand.id} brand={brand} fonts={fonts} source={source} initialPattern={params().get('pattern')} onSelect={(id) => writeUrl({ pattern: id })} onTemplate={(id) => openBuilt(brand.id, 'template', id)} />}
            {(view === 'documents' || view === 'pack') && available.has('pack') && <div className="section-switch">
              <Segmented label="Documents or client pack" value={view} onChange={go} options={[
                { value: 'documents', label: 'Documents', title: 'Reports, briefs and portfolios to write, as Word and print-ready pages' },
                { value: 'pack', label: 'Client pack', title: 'A welcome guide, quick-start sheet and brand reference for a client, built as you choose' }
              ]} />
            </div>}
            {view === 'templates' && available.has('templates') && <div className="view">
              <TemplateStudio key={brand.id} brand={brand} fonts={fonts} resolveAsset={source.url} initialTemplate={params().get('template')} onSelect={(id) => writeUrl({ template: id })}
                onPrint={SHARED || !available.has('printer') ? undefined : printTemplate} onPrinterPackage={downloadPrinterPackage} printerWebsite={{ website: brand.printer?.website }}
              aside={(template) => {
                const study = available.has('vehicles') && hasProvinceFleet(brand) && studyForTemplate(template)
                return (
                  <div className="template-about">
                    {template.description && <p>{template.description}</p>}
                    <ManualSources brand={brand} sources={template.sources} openManual={openManual} />
                    {study && <button type="button" className="button button--quiet" onClick={() => inspect(study)}>Open {study.sourcePage} in Vehicles</button>}
                    <TemplateElements brand={brand} template={template} />
                  </div>
                )
              }} /></div>}
            {view === 'printer' && <TemplatePrinter brand={brand} source={source} request={printerSession} ready={Boolean(fonts)} onPrint={printTemplate} onImport={importPrinterDesign} />}
            {view === 'extension' && ExtensionView && <div className="view">
              <ExtensionView key={brand.id} brand={brand} fonts={fonts} />
            </div>}
            {view === 'web' && available.has('web') && <Web key={brand.id} brand={brand} fonts={fonts} source={source} />}
            {view === 'maps' && hasMaps(brand) && <Maps key={brand.id} brand={brand} />}
            {view === 'vehicles' && available.has('vehicles') && <Vehicles example={example} saveBrand={saveSetup} openGuides={() => openSetup('vehicles')} requestedStudy={requestedStudy?.brand === brand.id ? requestedStudy.model : null} onStudyHandled={setRequestedStudy} openManual={openManual} key={brand.id + (example ? ':guide' : '')} brand={brand} fonts={fonts} source={source} />}
            {view === 'clothing' && available.has('clothing') && <Clothing example={example} openManual={openManual} key={brand.id + (example ? ':guide' : '')} brand={brand} fonts={fonts} source={source} />}
            {view === 'devices' && available.has('devices') && <Devices example={example} key={brand.id + (example ? ':guide' : '')} brand={brand} fonts={fonts} source={source} />}
            {view === 'imagery' && <Imagery key={brand.id} brand={brand} fonts={fonts} />}
            {view === 'documents' && available.has('documents') && <Documents key={brand.id} brand={brand} fonts={fonts} source={source} />}
            {view === 'pack' && available.has('pack') && <ClientPack onBrands={() => go('brands')} key={brand.id} brand={brand} fonts={fonts} brands={providers.map((id) => ({ id, name: brandName(id) }))} loadBrand={loadBrand} />}
            {view === 'guide' && <Guide entries={entries} openComponent={inspect} setup={SHARED ? null : () => openSetup()} onSave={saveSetup} onRules={SHARED ? null : () => go('rules')} key={brand.id} brand={brand} fonts={fonts} openManual={openManual} />}
            {view === 'rules' && available.has('rules') && <BrandRules key={brand.id} brand={brand} fonts={fonts} onSave={saveSetup} initialTopic={params().get('topic')} onTopic={(id) => writeUrl({ topic: id })} />}
            {view === 'motion' && <Motion key={brand.id} brand={brand} source={source} initialStudy={params().get('study')} onSelect={(id) => writeUrl({ study: id })} />}
            {view === 'kit' && <Kit brand={brand} fonts={fonts} source={source} />}
            {view === 'setup' && !SHARED && <Setup brand={brand} fonts={fonts} entries={entries} go={go} open={inspect} read={(book, page) => go('guide', { book, page })} saveBrand={saveSetup} />}
            {view === 'brand' && <BrandEditor setup={() => openSetup()} brand={base} fonts={fonts} onChange={update} onSave={save} saved={Boolean(saved[brand.id]) && !changed}
              canReset={changed} onReset={() => setCurrent((state) => ({ ...state, brand: structuredClone(state.original) }))} />}
            {view === 'new' && <NewBrand fonts={libraryFonts} existing={brandIds} onCreate={create} />}
            {view === 'manuals' && <Manuals fonts={fonts} inspect={inspect} openStudy={available.has('vehicles') ? openStudy : null} brand={brand} openBuilt={openBuilt} brandIndex={brandIndex} />}
            {view === 'brands' && <BrandLibrary current={brand.id} installed={installed} saved={saved} catalog={catalog} builtIn={BUILT_IN.map((id) => ({ id, name: builtInName(id) }))}
              updateFor={updateFor} onOpen={(id) => { select(id); go('overview') }} onRemove={forget} onAddUrl={addFromUrl} onOpenFile={() => fileInput.current?.click()}
              onUpdate={async (entry) => { await downloadPack({ url: entry.url, name: entry.name, catalog: entry.catalog }); if (brand.id === entry.id) select(entry.id) }}
              onCatalogsChanged={refreshCatalog} />}
          </Suspense>
          </SectionError>
        )}
        {view === 'brand' && (saved[brand?.id] || installedIds.includes(brand?.id)) && !BUILT_IN.includes(brand?.id) && (
          <p className="muted footnote"><button type="button" className="link" onClick={() => forget(brand.id)}>Remove {brand.id} from this browser</button></p>
        )}
      </main>
    </div>
    </Shared.Provider>
  )
}
