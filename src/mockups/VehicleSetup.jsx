import { useState } from 'react'
import { lengthOf } from './vehicle-models.js'
import { isArticulated } from './vehicle-configuration.js'
import { withVehicleGuide } from './vehicle-livery.js'
import { distanceRange } from './camera-views.js'
import { Select } from '../ui/Select.jsx'

// A text buffer lets a user type a minus sign or decimal point without
// clamping a partly entered value or making every keystroke an undo step.
export const ExactValue = ({ label, value, min, max, onChange, step = 0.001, unit }) => {
  const [draft, setDraft] = useState(null)
  const finish = () => {
    const n = Number(draft)
    if (draft !== null && draft.trim() && Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n)))
    setDraft(null)
  }
  return (
    <label className="field vehicle-value">
      <span className="field__label">
        {label}
        {unit ? ' (' + unit + ')' : ''}
      </span>
      <input
        aria-label={label + (unit ? ' (' + unit + ')' : '')}
        type="number"
        min={min}
        max={max}
        step={step}
        inputMode="decimal"
        value={draft ?? Number(value.toFixed(3))}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={finish}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
          if (e.key === 'Escape') setDraft(null)
        }}
      />
    </label>
  )
}

export const CameraControls = ({ camera, model, onChange, reset }) => {
  if (!camera || camera.projection !== 'perspective') return null
  const range = distanceRange(camera.fov ?? 33, lengthOf(model) / 4.7)
  const field = (key, label, unit, min, max, step) => (
    <ExactValue
      label={label}
      unit={unit}
      value={camera[key] ?? 0}
      min={min}
      max={max}
      step={step}
      onChange={(value) => onChange({ [key]: value })}
    />
  )
  return (
    <details className="mockup__more vehicle-camera">
      <summary>Camera angle and zoom</summary>
      <section>
        <p className="field__hint">
          Orbit the vehicle or enter values. A turn of 0° shows the left side. A negative turn looks towards the front.
        </p>
        <div className="mockup__grid2">
          {field('azimuth', 'Turn', '°', -180, 180, 1)}
          {field('elevation', 'Elevation', '°', 0, 90, 1)}
        </div>
        {field('distance', 'Camera distance', 'm', range.min, range.max, 0.1)}
        {field('fov', 'Field of view', '°', 10, 80, 0.1)}
        {isArticulated(model) && <>
          {field('hitch', 'Trailer angle', '°', -65, 65, 0.1)}
          <p className="field__hint">The trailer straightens for panel editing and elevation drawings.</p>
        </>}
        <span className="field__label">Camera target</span>
        <div className="vehicle-camera__target">
          {field('x', 'Length', 'm', -50, 50, 0.1)}
          {field('y', 'Height', 'm', -50, 50, 0.1)}
          {field('z', 'Depth', 'm', -50, 50, 0.1)}
        </div>
        <button type="button" className="button button--quiet" onClick={reset}>
          Reset camera
        </button>
      </section>
    </details>
  )
}

export const VehicleGuideForm = ({ brand, saveBrand, studio, initialId, disabled, openGuides }) => {
  const items = (brand.vehicles?.liveries ?? []).filter((item) => item.project)
  const current = items.find((item) => item.id === initialId)
  const [id, setId] = useState(current?.id ?? '')
  const [name, setName] = useState(current?.label ?? '')
  const [description, setDescription] = useState(current?.description ?? '')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const select = (value) => {
    const item = items.find((i) => i.id === value)
    setId(value)
    setName(item?.label ?? '')
    setDescription(item?.description ?? '')
    setError('')
    setMessage('')
  }
  const save = () => {
    setMessage('')
    setError('')
    try {
      const next = withVehicleGuide(brand, {
        id,
        name,
        description,
        project: studio.current.projectWithView(),
        preview: studio.current.previewImage()
      })
      saveBrand(next)
      setId(id || next.vehicles.liveries.at(-1).id)
      setMessage('Saved to Guides and Brand designs in this browser.')
    } catch (err) {
      setError(err.message)
    }
  }
  return (
    <section className="vehicle-guide">
      <div className="mockup__heading">
        <h2>Vehicle guides</h2>
        <button className="link" type="button" onClick={openGuides}>
          Browse guides
        </button>
      </div>
      {saveBrand ? (
        <>
          <p className="field__hint">
            Keep the vehicle, paint, artwork and camera together as an editable example. Saving also keeps your current brand
            edits in this browser.
          </p>
          {items.length > 0 && (
            <Select
              aria-label="Guide to save"
              value={id}
              onChange={select}
              options={[
                { value: '', label: 'Create a new guide' },
                ...items.map((item) => ({ value: item.id, label: 'Update ' + item.label }))
              ]}
            />
          )}
          <label className="field">
            <span className="field__label">Guide name</span>
            <input
              type="text"
              maxLength={90}
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setMessage('')
              }}
              placeholder="e.g. Service van, left side"
            />
          </label>
          <label className="field">
            <span className="field__label">Description (optional)</span>
            <input
              type="text"
              maxLength={160}
              value={description}
              onChange={(e) => {
                setDescription(e.target.value)
                setMessage('')
              }}
            />
          </label>
          <button type="button" className="button" disabled={!name.trim() || disabled} onClick={save}>
            {id ? 'Update vehicle guide' : 'Save to guides'}
          </button>
          {message && (
            <p role="status" className="field__hint">
              {message}
            </p>
          )}
          {error && (
            <p role="alert" className="error">
              {error}
            </p>
          )}
        </>
      ) : (
        <p className="field__hint">Switch to the approved brand to add a guide.</p>
      )}
    </section>
  )
}
