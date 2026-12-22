import { useEffect, useMemo, useRef, useState } from 'react'
import { Downloads } from '../app/ui.jsx'
import { PRINT_SETTINGS, checkPrint, metres, printDefaults, printPanels, printPanelSheet } from './print-panels.js'

// The artwork cut into printable panels, with the film it takes: numbered on the flat drawing, on a
// sheet for a print shop to correct and sign.
export const PrintPanels = ({ studio, brand, project, model, configuration, areas, onClose }) => {
  const ref = useRef(null)
  const [options, setOptions] = useState(null)
  const [error, setError] = useState('')
  // What is typed, which may be half a number; the sheet uses it held to its limits.
  const [typed, setTyped] = useState(printDefaults)
  useEffect(() => {
    let live = true
    ref.current.showModal()
    studio.current.drawing(brand.name).then((next) => live && setOptions(next), (problem) => live && setError(problem.message))
    return () => { live = false }
  }, [])
  const plan = useMemo(() => options && printPanels({ views: options.find(({ value }) => value === 'sheet').views, layers: project.layers, areas, settings: typed }), [options, typed])
  const date = useMemo(() => new Date().toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }), [])
  const sheet = useMemo(() => plan?.panels.length ? printPanelSheet({ brand: brand.name, model, configuration, options, plan, date }) : null, [plan])
  return <dialog className="vehicle-drawing print-panels" ref={ref} aria-labelledby="panels-title" onClose={onClose}>
    <header className="mockup__heading">
      <h2 id="panels-title">Print panels</h2>
      <button type="button" className="button button--quiet icon-button" aria-label="Close print panels" onClick={() => ref.current.close()}>×</button>
    </header>
    {error ? <p role="alert">{error}</p> : !plan ? <p role="status">Measuring the artwork…</p> : !sheet ? <p>There is no artwork to print yet. Add a wrap in Configure, or a logo in Artwork.</p> : <>
      <div className="print-panels__settings">{Object.entries(PRINT_SETTINGS).map(([key, { label, min, max }]) => <label className="field" key={key}>
        <span className="field__label">{label}, mm</span>
        <input type="number" inputMode="numeric" min={min} max={max} value={typed[key]} onChange={(event) => setTyped({ ...typed, [key]: event.target.value === '' ? '' : Number(event.target.value) })} onBlur={() => setTyped(checkPrint(typed))} />
      </label>)}</div>
      <p className="print-panels__sum" role="status"><strong>{plan.panels.length} {plan.panels.length === 1 ? 'panel' : 'panels'}</strong> · about {metres(plan.length, 1)} m of film, {metres(plan.film, 1)} m²</p>
      <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(sheet)}`} alt={`Print panels for ${brand.name}: ${plan.panels.length} numbered on the vehicle, with their sizes`} />
      <div className="vehicle-drawing__actions"><Downloads make={() => sheet} name={`${brand.id}-print-panels`} width={2400} /></div>
      <p className="field__hint">An estimate from the preview model. Measure the vehicle and confirm the panels, film and bleed with the print shop.</p>
    </>}
  </dialog>
}
