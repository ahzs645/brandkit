// Adding a vehicle to the brand, or changing one it has: from a shape brandkit ships, at the
// brand's own size, or from the brand's own 3D file. It saves to `brand.vehicles.models`
// (brand-vehicles.js), so it travels in the brand's kit and pack.

import { useEffect, useMemo, useRef, useState } from 'react'
import { colour, colourName } from '../engine/brand.js'
import { Select } from '../ui/Select.jsx'
import { AREA_FRAMES } from './vehicle-layout.js'
import { BASE_SIZES, CATEGORIES, vehicleEntries, vehicleModels, withBrandVehicle } from './brand-vehicles.js'
import { VEHICLE_MODELS } from './vehicle-models.js'
import { MAX_SAVED_MODEL_BYTES, guessMaterials, readGlb } from './glb-file.js'

const FACES = [
  { value: '+z', label: '+Z, the usual way' }, { value: '-z', label: '−Z' }, { value: '+x', label: '+X' }, { value: '-x', label: '−X' }
]
const round = (value) => Math.round(value * 1000) / 1000
const base64 = (bytes) => {
  let out = ''
  for (let at = 0; at < bytes.length; at += 0x8000) out += String.fromCharCode(...bytes.subarray(at, at + 0x8000))
  return btoa(out)
}
/** Panels to begin with on a shape brandkit has never seen, from its size alone. */
const startingAreas = ({ length, width, height }) => ({
  left: { x: 0, y: round(height * 0.48), width: round(length * 0.45), height: round(height * 0.26) },
  right: { x: 0, y: round(height * 0.48), width: round(length * 0.45), height: round(height * 0.26) },
  rear: { x: 0, y: round(height * 0.5), width: round(width * 0.55), height: round(height * 0.22) }
})
const areaNumbers = ({ label, origin, width, height }) => ({ label, x: round(origin[0]), y: round(origin[1]), ...(origin[2] && { z: round(origin[2]) }), width: round(width), height: round(height) })

const Metres = ({ label, value, onChange, placeholder, required }) => <label className="field">
  <span className="field__label">{label} (m)</span>
  <input type="number" step="0.01" min="0" inputMode="decimal" required={required} placeholder={placeholder} value={value ?? ''}
    onChange={(event) => onChange(event.target.value === '' ? undefined : Number(event.target.value))} />
</label>

export const BrandVehicleForm = ({ brand, initial, startFrom, onSave, onClose }) => {
  const dialog = useRef(null)
  const picker = useRef(null)
  const current = initial ? vehicleModels(brand).find((item) => item.id === initial) : null
  const [from, setFrom] = useState(current?.file ? 'file' : 'base')
  const [spec, setSpec] = useState(() => current ? structuredClone(current) : { label: '', base: Object.hasOwn(BASE_SIZES, startFrom) ? startFrom : 'sprinter-144' })
  const [model, setModel] = useState(null)
  const [shape, setShape] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { dialog.current.showModal() }, [])
  const set = (changes) => { setError(''); setSpec((now) => ({ ...now, ...changes })) }

  const bases = useMemo(() => Object.keys(BASE_SIZES).map((id) => ({ value: id, label: VEHICLE_MODELS[id].label, group: VEHICLE_MODELS[id].group })), [])
  const colours = useMemo(() => [{ value: '', label: 'Keep the current paint' }, ...Object.keys(brand.colours ?? {}).filter((key) => /^#[0-9a-f]{6}$/i.test(colour(brand, key) ?? '')).map((key) => ({ value: key, label: colourName(brand, key) }))], [brand])
  const natural = from === 'base' ? BASE_SIZES[spec.base] : null
  // The panels as they will be, with this form's numbers over the shape's own.
  const areas = useMemo(() => {
    if (from === 'file') return spec.areas ?? {}
    const entry = vehicleEntries({ ...brand, vehicles: { models: [{ ...spec, id: 'draft-vehicle', label: 'Draft' }] } })['draft-vehicle']
    return Object.fromEntries(Object.entries(entry?.layout.areas ?? {}).map(([id, area]) => [id, areaNumbers(area)]))
  }, [spec, from, brand])
  const setArea = (id, changes) => set({ areas: { ...spec.areas, [id]: { ...areas[id], ...changes } } })
  const dropArea = (id) => {
    const { [id]: _, ...rest } = spec.areas ?? {}
    set({ areas: from === 'base' && Object.hasOwn(entryAreas(spec.base), id) ? { ...rest, [id]: false } : rest })
  }
  const spare = Object.entries(AREA_FRAMES).filter(([id]) => !areas[id]).map(([value, { label }]) => ({ value, label }))

  const measure = async (bytes, front) => {
    const { measureGlb } = await import('./glb-measure.js')
    return measureGlb(bytes, front)
  }
  const chooseFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setBusy(true)
    setError('')
    try {
      if (file.size > MAX_SAVED_MODEL_BYTES) throw new Error(`This file is ${(file.size / 1048576).toFixed(1)} MB. The browser can keep up to ${MAX_SAVED_MODEL_BYTES / 1048576} MB; put a larger one in the brand’s folder and name it in brand.json.`)
      const bytes = new Uint8Array(await file.arrayBuffer())
      const { materials } = readGlb(bytes)
      const front = spec.front ?? '+z'
      const size = await measure(bytes, front)
      // glTF is in metres. A length no vehicle has means the file is in other units.
      const length = size.x >= 1 && size.x <= 40 ? round(size.x) : 5
      const k = length / size.x
      setModel({ bytes, materials, name: file.name })
      setShape(size)
      const guess = guessMaterials(materials)
      set({ front, length, materials: guess, areas: startingAreas({ length, width: size.z * k, height: size.y * k }), label: spec.label || file.name.replace(/\.glb$/i, '').replace(/[-_]+/g, ' ') })
    } catch (problem) { setError(problem.message) } finally { setBusy(false) }
  }
  const turnFront = async (front) => {
    set({ front })
    if (!model) return
    try {
      const size = await measure(model.bytes, front)
      const k = spec.length / size.x
      setShape(size)
      set({ front, areas: startingAreas({ length: spec.length, width: size.z * k, height: size.y * k }) })
    } catch (problem) { setError(problem.message) }
  }
  const toggleMaterial = (role, name) => {
    const lists = { paint: [], glass: [], ...spec.materials }
    const on = lists[role].includes(name)
    const next = Object.fromEntries(Object.entries(lists).map(([key, names]) => [key, names.filter((item) => item !== name)]))
    if (!on) next[role].push(name)
    set({ materials: next })
  }
  const chip = (name) => {
    const [r, g, b] = model?.materials.find((item) => item.name === name)?.colour ?? []
    // glTF colours are linear; CSS says so with srgb-linear.
    return r == null ? null : <i style={{ background: `color(srgb-linear ${r} ${g} ${b})` }} />
  }
  const materialNames = [...new Set(model ? model.materials.map((item) => item.name) : [...(spec.materials?.paint ?? []), ...(spec.materials?.glass ?? [])])]

  const save = (event) => {
    event.preventDefault()
    setError('')
    try {
      const { base, file, materials, front, areas: own, creator, licence, source, licenceUrl, title, width, height, ...rest } = spec
      const files = {}
      let next = { ...rest, ...(own && Object.keys(own).length && { areas: own }) }
      if (from === 'base') next = { ...next, base, ...(base !== 'semi' && { width, height }) }
      else {
        if (!model && !file) throw new Error('Choose a 3D file first.')
        const path = model ? `vehicles/${current?.id ?? (spec.label.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'vehicle')}-${Date.now().toString(36)}.glb` : file
        if (model) files[path] = base64(model.bytes)
        next = { ...next, file: path, front, materials, creator, licence, source, licenceUrl, title, ...(model ? { thumbnail: undefined } : {}) }
      }
      const made = withBrandVehicle(brand, next, files)
      onSave(made, current?.id ?? made.vehicles.models.at(-1).id)
      dialog.current.close()
    } catch (problem) { setError(problem.message) }
  }

  return <dialog ref={dialog} className="vehicle-drawing brand-vehicle" aria-labelledby="brand-vehicle-title" onClose={onClose}>
    <form onSubmit={save}>
      <header className="mockup__heading">
        <h2 id="brand-vehicle-title">{current ? `Change ${current.label}` : `Add a vehicle to ${brand.name}`}</h2>
        <button type="button" className="button button--quiet icon-button" aria-label="Close" onClick={() => dialog.current.close()}>×</button>
      </header>
      <p className="field__hint">It is saved with the brand, so it travels in its kit and pack.</p>
      {!current && <div className="brand-vehicle__from" role="group" aria-label="Start from">
        <button type="button" aria-pressed={from === 'base'} onClick={() => { setFrom('base'); set({ areas: undefined, file: undefined, base: spec.base ?? 'sprinter-144', length: undefined }) }}><strong>A shape from the library</strong><span>At your own size, with your own panels</span></button>
        <button type="button" aria-pressed={from === 'file'} onClick={() => { setFrom('file'); set({ areas: undefined, width: undefined, height: undefined }) }}><strong>Your own 3D file</strong><span>A .glb of up to {MAX_SAVED_MODEL_BYTES / 1048576} MB</span></button>
      </div>}

      <div className="brand-vehicle__grid">
        <label className="field"><span className="field__label">Name</span>
          <input type="text" required maxLength={90} value={spec.label} placeholder="e.g. Depot van" onChange={(event) => set({ label: event.target.value })} /></label>
        <div className="field"><span className="field__label">Kind</span>
          <Select aria-label="Kind of vehicle" value={spec.category ?? (from === 'base' ? VEHICLE_MODELS[spec.base]?.category : 'Other')} options={CATEGORIES} onChange={(category) => set({ category })} /></div>
        <label className="field brand-vehicle__wide"><span className="field__label">Note (optional)</span>
          <input type="text" maxLength={300} value={spec.note ?? ''} placeholder="Which depot, model year, who drives it…" onChange={(event) => set({ note: event.target.value })} /></label>
      </div>

      {from === 'base' ? <div className="brand-vehicle__base">
        <img src={VEHICLE_MODELS[spec.base].thumbnail} alt="" />
        <div className="brand-vehicle__stack">
          <div className="field"><span className="field__label">Shape</span>
            <Select aria-label="Shape" value={spec.base} options={bases} onChange={(base) => set({ base, length: undefined, width: undefined, height: undefined, areas: undefined, category: undefined })} /></div>
          <div className="brand-vehicle__sizes">
            <Metres label="Length" value={spec.length} placeholder={String(natural[0])} onChange={(length) => set({ length })} />
            {spec.base !== 'semi' && <>
              <Metres label="Width" value={spec.width} placeholder={String(round(natural[1] * (spec.length ?? natural[0]) / natural[0]))} onChange={(width) => set({ width })} />
              <Metres label="Height" value={spec.height} placeholder={String(round(natural[2] * (spec.length ?? natural[0]) / natural[0]))} onChange={(height) => set({ height })} />
            </>}
          </div>
          <p className="field__hint">Leave a size empty to keep the shape’s own proportions.</p>
        </div>
      </div> : <div className="brand-vehicle__stack">
        <div className="mockup__row">
          <button type="button" className="button button--quiet" disabled={busy} onClick={() => picker.current.click()}>{busy ? 'Reading…' : model || spec.file ? 'Choose another file…' : 'Choose a .glb…'}</button>
          <span className="field__hint">{model?.name ?? spec.file ?? 'glTF 2.0 with its textures inside, uncompressed.'}</span>
          <input ref={picker} type="file" accept=".glb,model/gltf-binary" hidden aria-label="3D file" onChange={chooseFile} />
        </div>
        {(model || spec.file) && <>
          <div className="brand-vehicle__grid">
            <Metres label="Length" required value={spec.length} onChange={(length) => set({ length })} />
            <div className="field"><span className="field__label">Its front points</span><Select aria-label="Its front points" value={spec.front ?? '-x'} options={FACES} onChange={turnFront} /></div>
          </div>
          <p className="field__hint">If it stands sideways or backwards on the stage, come back and change where its front points.</p>
          {shape && spec.length > 0 && <p className="field__hint">{round(spec.length)} m long makes it {round(shape.z * spec.length / shape.x)} m wide and {round(shape.y * spec.length / shape.x)} m high.</p>}
          <fieldset className="brand-vehicle__materials"><legend>Which parts are painted, and which are glass?</legend>
            {materialNames.map((name) => <div key={name}><span>{chip(name)}{name}</span>
              {[['paint', 'Paint'], ['glass', 'Glass']].map(([role, label]) => <label key={role} className="mockup__check"><input type="checkbox" aria-label={`${name}: ${label.toLowerCase()}`} checked={Boolean(spec.materials?.[role]?.includes(name))} onChange={() => toggleMaterial(role, name)} /><span>{label}</span></label>)}
            </div>)}
          </fieldset>
          <div className="brand-vehicle__grid">
            <label className="field"><span className="field__label">Licence</span><input type="text" required maxLength={300} value={spec.licence ?? ''} placeholder="e.g. Our own model, CC0, CC BY 4.0" onChange={(event) => set({ licence: event.target.value })} /></label>
            <label className="field"><span className="field__label">Made by (optional)</span><input type="text" maxLength={300} value={spec.creator ?? ''} onChange={(event) => set({ creator: event.target.value })} /></label>
            <label className="field brand-vehicle__wide"><span className="field__label">Where it came from (optional)</span><input type="url" maxLength={500} placeholder="https://…" value={spec.source ?? ''} onChange={(event) => set({ source: event.target.value })} /></label>
          </div>
        </>}
      </div>}

      <div className="field"><span className="field__label">Starting paint</span>
        <Select aria-label="Starting paint" value={spec.colour ?? ''} options={spec.colour && !colours.some((item) => item.value === spec.colour) ? [...colours, { value: spec.colour, label: spec.colour }] : colours} onChange={(value) => set({ colour: value || undefined })} /></div>

      {Object.keys(areas).length > 0 && <details className="mockup__more brand-vehicle__areas"><summary>Panels that carry artwork · {Object.keys(areas).length}</summary>
        <p className="field__hint">In metres. Along is from the vehicle’s middle, negative towards the front. Up is from the road.</p>
        {Object.entries(areas).map(([id, area]) => <fieldset key={id}><legend>{area.label ?? AREA_FRAMES[id]?.label}</legend>
          {[['x', 'Along'], ['y', 'Up'], ['width', 'Width'], ['height', 'Height']].map(([key, label]) => <label key={key}><span>{label}</span>
            <input type="number" step="0.01" aria-label={`${area.label ?? AREA_FRAMES[id]?.label}: ${label.toLowerCase()}`} value={area[key] ?? 0} onChange={(event) => setArea(id, { [key]: Number(event.target.value) })} /></label>)}
          <button type="button" className="link" aria-label={`Remove ${area.label ?? AREA_FRAMES[id]?.label}`} onClick={() => dropArea(id)}>Remove</button>
        </fieldset>)}
        {spare.length > 0 && <Select aria-label="Add a panel" value="" placeholder="Add a panel…" options={spare}
          onChange={(id) => set({ areas: { ...spec.areas, [id]: { x: 0, y: 1, width: 1, height: 0.4 } } })} />}
      </details>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="vehicle-drawing__actions">
        <button type="submit" className="button" disabled={busy}>{current ? 'Save changes' : 'Add vehicle'}</button>
        <button type="button" className="button button--quiet" onClick={() => dialog.current.close()}>Cancel</button>
      </div>
    </form>
  </dialog>
}

const entryAreas = (base) => vehicleEntries({ vehicles: { models: [{ id: 'draft-vehicle', label: 'Draft', base }] } })['draft-vehicle'].layout.areas
