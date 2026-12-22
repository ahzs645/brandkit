import { useEffect, useRef, useState } from 'react'
import { download } from '../export/render.js'
import { Loading } from '../ui/Loading.jsx'

// The vehicle as the camera sees it, drawn once as vector paths while the dialog prevents further
// edits. The flat elevations are a view of the stage instead: see VectorStage.jsx.
export const VehicleDrawing = ({ studio, brand, model, parallel, onClose }) => {
  const ref = useRef(null)
  const [drawing, setDrawing] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let live = true
    ref.current.showModal()
    studio.current.cameraDrawing(brand.name).then((next) => live && setDrawing(next), (err) => live && setError(err.message))
    return () => { live = false }
  }, [])
  return <dialog className="vehicle-drawing" ref={ref} aria-labelledby="drawing-title" onClose={onClose}>
    <header className="mockup__heading">
      <h2 id="drawing-title">Current view as SVG</h2>
      <button type="button" className="button button--quiet icon-button" aria-label="Close drawing" onClick={() => ref.current.close()}>×</button>
    </header>
    {error ? <p role="alert">{error}</p> : !drawing ? <Loading shape="page" ratio={1.9} label="Drawing the visible panels and artwork…" /> : <>
      <div className="vehicle-drawing__actions">
        <button type="button" className="button button--quiet" onClick={() => ref.current.close()}>{parallel ? 'Back to 2D views' : 'Back to 3D'}</button>
        <button type="button" className="button" onClick={() => download(drawing.svg, `${brand.id}-${model}-camera.svg`, 'image/svg+xml')}>Download SVG</button>
      </div>
      <img src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(drawing.svg)}`} alt={`${brand.name} vehicle drawing · ${drawing.label}`} />
      <p className="field__hint">This drawing keeps the current angle and zoom. Edit the vehicle and visible markings in separate groups. The background is transparent.</p>
      {drawing.svg.includes('<image ') && <p className="field__hint">This drawing contains embedded artwork. Raster images and complex SVGs stay separate from the vehicle paths.</p>}
    </>}
  </dialog>
}
