import { useEffect, useRef, useState } from 'react'
import { download } from '../export/render.js'
import { hasProvinceFleet } from '../engine/workspace-sections.js'
import { Select } from '../ui/Select.jsx'

// Take a single snapshot while the modal prevents further edits, then allow
// switching elevations without rerendering the model or moving its camera.
export const VehicleDrawing = ({ studio, brand, model, current, parallel, onClose }) => {
  const ref = useRef(null)
  const [choices, setChoices] = useState([])
  const [view, setView] = useState(current ? 'camera' : 'sheet')
  const [error, setError] = useState('')
  const selected = choices.find((option) => option.value === view)
  useEffect(() => {
    let live = true
    ref.current.showModal()
    const render = async () => {
      try {
        const options = current ? [await studio.current.cameraDrawing(brand.name)] : await studio.current.drawing(brand.name)
        if (live) setChoices(options)
      } catch (err) {
        if (live) setError(err.message)
      }
    }
    render()
    return () => { live = false }
  }, [])
  return <dialog className="vehicle-drawing" ref={ref} aria-labelledby="drawing-title" onClose={onClose}>
    <header className="mockup__heading">
      <h2 id="drawing-title">{current ? 'Current view as SVG' : 'Flat vehicle drawing'}</h2>
      <button type="button" className="button button--quiet icon-button" aria-label="Close drawing" onClick={() => ref.current.close()}>×</button>
    </header>
    {error ? <p role="alert">{error}</p> : !selected ? <p role="status">{current ? 'Drawing the visible panels and artwork…' : 'Drawing five views from your model…'}</p> : <>
      <div className="vehicle-drawing__actions">
        {current ? <button type="button" className="button button--quiet" onClick={() => ref.current.close()}>{parallel ? 'Back to 2D views' : 'Back to 3D'}</button> : <Select aria-label="Drawing view" options={choices} value={view} onChange={setView} />}
        <button type="button" className="button" onClick={() => download(selected.svg, `${brand.id}-${model}-${view}.svg`, 'image/svg+xml')}>Download SVG</button>
      </div>
      <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(selected.svg)}`} alt={`${brand.name} vehicle drawing · ${selected.label}`} />
      <p className="field__hint">{current ? 'This drawing keeps the current angle and zoom. Edit the vehicle and visible markings in separate groups. The background is transparent.' : 'Edit the body and markings as separate groups. Choose one view for a clear background. Verify dimensions on the vehicle before production.'}</p>
      {view === 'manual' && model === 'semi' && <p className="field__hint">{hasProvinceFleet(brand) ? 'Like G16, this' : 'This'} combines a side-on tractor with a trailer in perspective. Use the elevations to check both sides and the rear doors.</p>}
      {!current && model === 'semi' && !choices.some(option => option.value === 'manual') && <p className="field__hint">The trailer in perspective is available with Wrap coverage set to None. All five elevations include your wrap.</p>}
      {selected.svg.includes('<image ') && <p className="field__hint">This drawing contains embedded artwork. Raster images and complex SVGs stay separate from the vehicle paths.</p>}
    </>}
  </dialog>
}
