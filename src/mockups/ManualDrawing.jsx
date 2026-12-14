import { useEffect, useRef, useState } from 'react'
import { Select } from '../ui/Select.jsx'
import { download } from '../export/render.js'
import { MANUAL_VIEWS, plateFor } from './manual-fleet.js'
import { manualIllustration } from './manual-art.js'

export const ManualDrawing = ({ model, label, initial, onClose, onCamera, onApply }) => {
  const ref = useRef(null)
  const [view, setView] = useState(plateFor(model, initial).id)
  const [image, setImage] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const chosen = plateFor(model, view)
  useEffect(() => {
    ref.current.showModal()
  }, [])
  useEffect(() => {
    let live = true
    setImage(null)
    setError('')
    manualIllustration(model, view)
      .then(({ svg }) => {
        if (live) setImage(svg)
      })
      .catch((err) => {
        if (live) setError(err.message)
      })
    return () => {
      live = false
    }
  }, [model, view])
  const apply = async () => {
    setBusy(true)
    try {
      await onApply(chosen)
      ref.current?.close()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <dialog ref={ref} className="vehicle-drawing vehicle-drawing--manual" aria-labelledby="manual-vehicle-title" onClose={onClose}>
      <header className="mockup__heading">
        <h2 id="manual-vehicle-title">{label} · Manual artwork</h2>
        <button
          type="button"
          className="button button--quiet icon-button"
          aria-label="Close manual artwork"
          onClick={() => ref.current.close()}
        >
          ×
        </button>
      </header>
      <div className="vehicle-drawing__actions">
        <Select
          aria-label="Manual illustration"
          disabled={busy}
          value={view}
          onChange={setView}
          options={MANUAL_VIEWS[model].map((v) => ({ value: v.id, label: v.page + ' · ' + v.title }))}
        />
        <button
          type="button"
          className="button button--quiet"
          disabled={!image}
          onClick={() => download(image, view + (model === 'tractor' ? '-cab' : '') + '.svg', 'image/svg+xml')}
        >
          Download manual SVG
        </button>
      </div>
      {image && <img src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(image)} alt={label + ' · ' + chosen.title} />}
      {error && <p role="alert">{error}</p>}
      <p className="field__hint">
        These editable paths come from the reconstructed manual page. Use the manual angle to keep your design, or apply the
        period paint and markings to replace it. Undo restores the design.
      </p>
      <div className="vehicle-drawing__actions">
        <button
          type="button"
          className="button button--quiet"
          disabled={busy}
          onClick={() => {
            onCamera(chosen)
            ref.current.close()
          }}
        >
          Use manual angle
        </button>
        <button type="button" className="button" disabled={!image || busy} onClick={apply}>
          {busy ? 'Applying…' : 'Apply period markings'}
        </button>
      </div>
    </dialog>
  )
}
