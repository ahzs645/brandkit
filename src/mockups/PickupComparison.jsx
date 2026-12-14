import { useState } from 'react'
import { Select } from '../ui/Select.jsx'
import { MANUAL_STUDIES } from './manual-fleet.js'
import { featuredPickup } from './province-fleet.js'

const references = [
  {
    value: '67',
    label: '1967 long bed',
    author: 'ElCapitan3D',
    url: 'https://sketchfab.com/3d-models/1967-chevrolet-c10-long-bed-69376409f80f4ad29791b56bc43836ca',
    note: 'The long bed and axle spacing are close to G17. The reference has a small rear window and a tow hitch.'
  },
  {
    value: '70',
    label: '1970 pickup',
    author: '1518vladimir',
    url: 'https://sketchfab.com/3d-models/1970-chevrolet-c10-pickup-60298384cf42465fa0878a30d4b2916a',
    note: 'The short bed shows how the shoulder turns around the corners. G17 has wider lamps and a deeper step.'
  }
]

// The reference renders are scaled uniformly to the same 5.5 m length.
// Frame sizes are in the centred studio coordinate system.
const parallel = (view, x, y, width, height) => ({ projection: 'orthographic', view, frame: { x, y, width, height } })
const views = [
  { value: 'g17', label: 'Three-quarter', camera: MANUAL_STUDIES[featuredPickup].camera },
  { value: 'rear', label: 'Rear', camera: parallel('rear', 0, 0.91, 3.42, (3.42 * 740) / 1060) },
  { value: 'side', label: 'Side', camera: parallel('side', 0, 0.9, 6.15, (6.15 * 590) / 1500) },
  { value: 'door', label: 'Door detail', camera: parallel('side', -0.68, 1.06, 1.92, 1.92) }
]
export const initialComparison = views[0]
export const fleetDownloads = import.meta.env.BASE_URL + 'examples/bc-province-1977/'

export function PickupComparison({ disabled, onAngle, close }) {
  const [reference, setReference] = useState(references[0])
  const [pose, setPose] = useState(initialComparison)
  const match = (item) => {
    setPose(item)
    onAngle(item.camera)
  }
  const source = new URL(`./models/comparisons/${reference.value}-${pose.value}.webp`, import.meta.url).href
  return (
    <section className="pickup-compare" aria-label="Pickup comparison">
      <div className="pickup-compare__controls">
        <Select
          aria-label="Reference pickup"
          disabled={disabled}
          value={reference.value}
          options={references}
          onChange={(value) => {
            setReference(references.find((item) => item.value === value))
            match(pose)
          }}
        />
        <Select
          aria-label="Comparison angle"
          disabled={disabled}
          value={pose.value}
          options={views}
          onChange={(value) => match(views.find((item) => item.value === value))}
        />
        <button className="button button--quiet" type="button" onClick={close} aria-label="Close comparison">
          ×
        </button>
      </div>
      <img src={source} alt={reference.label + ' · ' + pose.label} />
      <div className="pickup-compare__description">
        <p>{reference.note}</p>
        <div>
          <a href={reference.url} target="_blank" rel="noreferrer">
            {reference.author} ↗
          </a>
          <a href={fleetDownloads + 'C10-comparison.pdf'} download>
            Comparison PDF
          </a>
          <button type="button" className="link" disabled={disabled} onClick={() => match(pose)}>
            Match angle
          </button>
        </div>
      </div>
    </section>
  )
}
