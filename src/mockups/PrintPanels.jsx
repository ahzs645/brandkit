import { useEffect, useMemo, useRef, useState } from 'react'
import { Downloads, Segmented } from '../app/ui.jsx'
import { PRINT_SETTINGS, checkPrint, filmLayout, fittedPlan, metres, printDefaults, printPanels, printPanelSheet } from './print-panels.js'
import { Loading } from '../ui/Loading.jsx'

/** The picture of a mark in few pixels, enough to find the line round it. */
const pixelsOf = async (url, aspect) => {
  const image = new Image()
  image.src = url
  await image.decode()
  const canvas = document.createElement('canvas'), long = 200
  canvas.width = Math.max(1, Math.round(aspect >= 1 ? long : long * aspect))
  canvas.height = Math.max(1, Math.round(aspect >= 1 ? long / aspect : long))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  context.drawImage(image, 0, 0, canvas.width, canvas.height)
  return context.getImageData(0, 0, canvas.width, canvas.height)
}

/** nestFilm() in a worker, ended when `signal` is. */
const nestAside = (pieces, settings, signal) => new Promise((resolve, reject) => {
  if (signal.aborted) { resolve(null); return }
  const worker = new Worker(new URL('./film-worker.js', import.meta.url), { type: 'module' })
  const end = (finish) => (value) => { worker.terminate(); finish(value) }
  worker.onmessage = ({ data }) => (data.error ? end(reject)(new Error(data.error)) : end(resolve)(data.nested))
  worker.onerror = (event) => end(reject)(new Error(event.message || 'The panels could not be fitted.'))
  signal.addEventListener('abort', () => end(resolve)(null))
  worker.postMessage({ pieces, settings })
})

/**
 * A strip of a wrap, in the drawing's units, with its bleed: beyond each edge the artwork is mirrored, so
 * that lines and colours run on across the cut. The first strip holds the artwork, which the others refer to.
 */
const wrapStrip = (art, { x, y, width, height }, { part, parts, margin }, id) => {
  // The mirrors lap a hair under the edge, so no line shows between.
  const lap = 0.15, turn = (at, start, size) => (at === 1 ? 0 : 2 * (at ? start + size - lap : start + lap))
  const beside = [...(part === 1 ? [0] : []), 1, ...(part === parts ? [2] : [])]
  const mirrors = margin ? beside.flatMap((a) => [0, 1, 2].filter((b) => a !== 1 || b !== 1).map((b) => [a, b])) : []
  return mirrors.map(([a, b]) => `<use href="#${id}" transform="translate(${turn(a, x, width)} ${turn(b, y, height)}) scale(${a === 1 ? 1 : -1} ${b === 1 ? 1 : -1})"/>`).join('')
    + (part > 1 ? `<use href="#${id}"/>` : `<clipPath id="${id}-edge"><rect x="${x}" y="${y}" width="${width}" height="${height}"/></clipPath><g id="${id}" clip-path="url(#${id}-edge)">${art}</g>`)
}

/** The drawing with every reference written out: the PDF writer leaves out references to larger pieces. */
const writtenOut = (svg) => {
  const page = new DOMParser().parseFromString(svg, 'image/svg+xml')
  // The innermost come first in the list of definitions only by chance, so go on until none is left.
  for (let round = 0, uses; round < 6 && (uses = [...page.querySelectorAll('use')]).length; round++) for (const use of uses) {
    const source = page.getElementById(use.getAttribute('href')?.slice(1) ?? '')
    const group = page.createElementNS('http://www.w3.org/2000/svg', 'g')
    if (use.hasAttribute('transform')) group.setAttribute('transform', use.getAttribute('transform'))
    if (source) group.append(source.cloneNode(true))
    use.replaceWith(group)
  }
  return new XMLSerializer().serializeToString(page)
}
/** A PDF page is 5.08 m long at most: longer film is drawn at a tenth, as print shops do. */
const LONGEST_PAGE = 5000

// The artwork cut into printable panels, with the film it takes: numbered on the flat drawing, on a
// sheet for a print shop to correct and sign, and laid out on the film itself.
export const PrintPanels = ({ studio, brand, project, model, configuration, areas, onClose }) => {
  const ref = useRef(null), pictures = useRef(new Map())
  const [options, setOptions] = useState(null)
  const [error, setError] = useState('')
  const [shown, setShown] = useState('vehicle')
  // What is typed, which may be half a number; the sheet uses it held to its limits.
  const [typed, setTyped] = useState(printDefaults)
  // The plan the pieces were last fitted for, and how.
  const [fitted, setFitted] = useState(null)
  useEffect(() => {
    let live = true
    ref.current.showModal()
    studio.current.drawing(brand.name).then((next) => live && setOptions(next), (problem) => live && setError(problem.message))
    return () => { live = false }
  }, [])
  const views = options?.find(({ value }) => value === 'sheet').views
  // By what the settings come to: leaving a field changes nothing, and must not start again under a click.
  const settings = JSON.stringify(checkPrint(typed))
  const plan = useMemo(() => options && printPanels({ views, layers: project.layers, areas, settings: JSON.parse(settings) }), [options, settings])
  useEffect(() => {
    if (!plan?.panels.length) return undefined
    const stop = new AbortController()
    const fit = async () => {
      const [{ cutOutline }, { artwork }] = await Promise.all([import('./film-nest.js'), import('./vehicle-drawing.js')])
      const urls = studio.current.printArtwork(), mm = (value) => value * 1000
      const pieces = await Promise.all(plan.panels.map(async (panel, i) => {
        const [width, height] = [mm(panel.width), mm(panel.height)], box = [[0, 0], [width, 0], [width, height], [0, height]]
        const shift = mm(panel.margin - panel.from)
        if (panel.kind === 'wrap') {
          const { wrap, density, vinylArt } = views.find(({ name }) => name === panel.side), k = 1000 / density, id = `wrap-${panel.side}`
          return { outline: box, art: vinylArt && `<g transform="translate(${shift - wrap.x * k} ${mm(panel.margin) - wrap.y * k}) scale(${k})">${wrapStrip(vinylArt, wrap, panel, id)}</g>` }
        }
        const layer = project.layers.find(({ id }) => id === panel.layer), url = urls[layer.id]
        const across = mm(layer.placement.width), down = across / layer.aspect
        const art = url && `<g transform="translate(${shift} ${mm(panel.margin)})">${artwork(url, `film-${i}`, across, down)}</g>`
        if (panel.parts > 1 || !url) return { outline: box, art }
        if (!pictures.current.has(url)) pictures.current.set(url, pixelsOf(url, layer.aspect))
        return { outline: cutOutline(await pictures.current.get(url), { width: across, height: down, edge: mm(panel.margin) }), art }
      }))
      const nested = await nestAside(pieces.map(({ outline }) => ({ outline })), { width: plan.settings.roll, gap: plan.settings.gap, sets: plan.settings.sets }, stop.signal)
      if (!stop.signal.aborted) setFitted({ plan, nested, outlines: pieces.map(({ outline }) => outline), art: pieces.map(({ art }) => art) })
    }
    // After a pause in typing.
    const wait = setTimeout(() => fit().catch((problem) => { if (!stop.signal.aborted) { console.error(problem); setFitted({ plan, nested: null }) } }), 250)
    return () => { stop.abort(); clearTimeout(wait) }
  }, [plan])
  const fit = fitted?.plan === plan ? fitted : null
  const final = useMemo(() => plan && fittedPlan(plan, fit?.nested), [plan, fit])
  const date = useMemo(() => new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }), [])
  const sheet = useMemo(() => final?.panels.length ? printPanelSheet({ brand: brand.name, model, configuration, options, plan: final, date }) : null, [final])
  const film = useMemo(() => (fit?.nested ? filmLayout({ brand: brand.name, plan: final, outlines: fit.outlines, art: fit.art }) : null), [fit])
  const long = fit?.nested ? Math.ceil(fit.nested.length) : 0, scale = long > LONGEST_PAGE ? 0.1 : 1
  const saved = fit?.nested ? plan.length - final.length : 0
  const picture = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  return <dialog className="vehicle-drawing print-panels" ref={ref} aria-labelledby="panels-title" onClose={onClose}>
    <header className="mockup__heading">
      <h2 id="panels-title">Print panels</h2>
      <button type="button" className="button button--quiet icon-button" aria-label="Close print panels" onClick={() => ref.current.close()}>×</button>
    </header>
    {error ? <p role="alert">{error}</p> : !plan ? <Loading shape="line" label="Measuring the artwork…" /> : !sheet ? <p>There is no artwork to print yet. Add a wrap in Configure, or a logo in Artwork.</p> : <>
      <div className="print-panels__settings">{Object.entries(PRINT_SETTINGS).map(([key, { label, unit = ', mm', min, max }]) => <label className="field" key={key}>
        <span className="field__label">{label}{unit}</span>
        <input type="number" inputMode="numeric" min={min} max={max} value={typed[key]} onChange={(event) => setTyped({ ...typed, [key]: event.target.value === '' ? '' : Number(event.target.value) })} onBlur={() => setTyped(checkPrint(typed))} />
      </label>)}</div>
      <p className="print-panels__sum" role="status"><strong>{plan.panels.length} {plan.panels.length === 1 ? 'panel' : 'panels'}</strong>{plan.settings.sets > 1 && ` for each of ${plan.settings.sets} vehicles`} · {!fit ? 'fitting them on the film…' : <>about {metres(final.length, 1)} m of film, {metres(final.film, 1)} m²{saved >= 0.1 && ` · ${metres(saved, 1)} m less than in rows`}</>}</p>
      <Segmented options={[{ value: 'vehicle', label: 'On the vehicle' }, { value: 'film', label: 'On the film' }]} value={shown} onChange={setShown} label="Show the panels" />
      {shown === 'vehicle' ? <img src={picture(sheet)} alt={`Print panels for ${brand.name}: ${plan.panels.length} numbered on the vehicle, with their sizes`} />
        : film ? <div className="print-panels__film" tabIndex={0} role="group" aria-label="Film layout"><img src={picture(film)} style={{ aspectRatio: `${Math.ceil(fit.nested.length)} / ${plan.settings.roll}`, minWidth: Math.round(150 * fit.nested.length / plan.settings.roll), maxWidth: Math.round(440 * fit.nested.length / plan.settings.roll) }} alt={`Film layout: ${fit.nested.placed.length} pieces on ${metres(final.length, 1)} m of ${plan.settings.roll} mm film`} /></div>
          : <p role="status">{fit ? 'The panels could not be fitted on this film.' : 'Fitting the panels on the film…'}</p>}
      {(shown === 'vehicle' || film) && <div className="vehicle-drawing__actions">{shown === 'film'
        ? <Downloads key="film" make={(print) => (print ? writtenOut(film) : film)} name={`${brand.id}-film-layout`} width={4800} rendered={{ physical: [long, plan.settings.roll].map((value) => `${value * scale}mm`) }} labels={scale < 1 ? { pdf: 'PDF, 1:10' } : {}} />
        : <Downloads key="sheet" make={() => sheet} name={`${brand.id}-print-panels`} width={2400} />}</div>}
      <p className="field__hint">{shown === 'film' ? 'Real size in millimetres. The cut lines and the numbers are in groups of their own, CutContour and Labels. Have the print shop check it before cutting.' : 'An estimate from the preview model. Measure the vehicle and confirm the panels, film and bleed with the print shop.'}</p>
    </>}
  </dialog>
}
