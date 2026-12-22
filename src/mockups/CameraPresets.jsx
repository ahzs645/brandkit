import { ABOVE, DIRECTIONS, HEIGHTS, LENSES, describeCamera, fovOf, matchPresets } from './camera-views.js'
import './camera-views.css'

// The directions as they lie around a vehicle seen from above, facing left.
const PLAN = ['front-right', 'right', 'rear-right', 'front', 'above', 'rear', 'front-left', 'left', 'rear-left']
  .map((id) => id === ABOVE.id ? ABOVE : DIRECTIONS.find((item) => item.id === id))

const Choices = ({ label, options, value, onChange }) => <div className="camera-presets__row" role="group" aria-label={label}>
  {options.map((option) => <button key={option.value} type="button" title={option.title} aria-label={option.name} aria-pressed={option.value === value} onClick={() => onChange(option)}>{option.label}</button>)}
</div>

/**
 * Where the photograph is taken from, in three independent choices: direction, height and lens.
 * Each keeps the other two, the vehicle's size in the picture, the target and the artwork.
 */
export const CameraPresets = ({ camera, onAim }) => {
  if (camera?.projection !== 'perspective') return null
  const shown = matchPresets(camera)
  return <section className="camera-presets">
    <h2>Viewpoint</h2>
    <p className="field__hint" role="status">{describeCamera(camera)}</p>
    <div className="camera-presets__plan" role="group" aria-label="Direction">
      {PLAN.map((item) => <button key={item.id} type="button" aria-label={item.id === ABOVE.id ? 'From above' : `From the ${item.label.toLowerCase()}`} aria-pressed={shown.direction === item.id}
        onClick={() => onAim(item.id === ABOVE.id || shown.height === ABOVE.id ? { azimuth: item.azimuth, elevation: item.elevation ?? HEIGHTS[1].elevation } : { azimuth: item.azimuth })}>{item.label}</button>)}
    </div>
    <span className="field__label">Height</span>
    <Choices label="Camera height" value={shown.height} onChange={({ elevation }) => onAim({ elevation })}
      options={HEIGHTS.map((item) => ({ ...item, value: item.id }))} />
    <span className="field__label">Lens, wide to long</span>
    <Choices label="Lens" value={shown.lens} onChange={({ value }) => onAim({ fov: fovOf(value) })}
      options={LENSES.map(({ mm, title }) => ({ value: mm, label: String(mm), name: `${mm} mm`, title }))} />
    <p className="field__hint">Focal lengths in millimetres, as on a full-frame camera. The vehicle stays the same size.</p>
  </section>
}
