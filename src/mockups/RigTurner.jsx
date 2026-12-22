// Turning a tractor and its trailer separately: a plan of the rig seen from above, with the viewer
// below it. Drag either part, use its slider, or choose an arrangement. The arithmetic is in
// rig-pose.js; the studio keeps the part that is not turned where it is on screen.

import { useRef, useState } from 'react'
import { HITCH_LIMIT, RIG_VIEWS, matchRigView, otherSide, partTurns, wrapAngle } from './rig-pose.js'

const PARTS = [
  ['front', 'Front (tractor)', 'Turn the front'],
  ['trailer', 'Trailer', 'Turn the trailer']
]
const facing = (turn) => {
  const names = ['left side', 'left side and rear', 'rear', 'right side and rear', 'right side', 'right side and front', 'front', 'left side and front']
  return names[Math.round((((turn % 360) + 360) % 360) / 45) % 8]
}

/** The rig from above, front at the left, turning on its coupling at the origin. */
const Plan = ({ front, trailer }) => <>
  <g data-part="trailer" transform={`rotate(${trailer})`}>
    <rect className="rig-plan__hit" x="-1.6" y="-2.2" width="10.4" height="4.4" />
    <rect className="rig-plan__trailer" x="-1.1" y="-1.25" width="9.4" height="2.5" rx=".2" />
    <path className="rig-plan__mark" d="M8.3 0V-1.05M8.3 0V1.05" />
  </g>
  <g data-part="front" transform={`rotate(${front})`}>
    <rect className="rig-plan__hit" x="-5" y="-2.2" width="3.5" height="4.4" />
    <rect className="rig-plan__chassis" x="-2.6" y="-.5" width="3.6" height="1" />
    <path className="rig-plan__front" d="M-1.7-1.35H-4.1Q-4.6-1.35-4.6-.8V.8Q-4.6 1.35-4.1 1.35H-1.7Z" />
    <path className="rig-plan__glass" d="M-4.2-.95V.95" />
  </g>
  <circle className="rig-plan__pin" r=".28" />
</>

const Icon = ({ front, trailer }) => <svg viewBox="-9 -6 18 12" aria-hidden="true"><g transform={`translate(${-2.2 * Math.cos(trailer * Math.PI / 180)} ${-2.2 * Math.sin(trailer * Math.PI / 180)})`}><Plan front={front} trailer={trailer} /></g></svg>

export const RigTurner = ({ camera, disabled, onTurn, onPose, onPerspective }) => {
  const plan = useRef(null)
  const drag = useRef(null)
  const [active, setActive] = useState(null)
  if (!camera) return null
  if (camera.projection !== 'perspective') return <section className="rig-turner">
    <h2>Front and trailer</h2>
    <p className="field__hint">The 2D views show the rig in line. Turn its parts in 3D.</p>
    <button type="button" className="button button--quiet" disabled={disabled} onClick={onPerspective}>Turn in 3D</button>
  </section>

  const turns = partTurns(camera)
  const chosen = matchRigView(camera)
  const side = chosen?.side ?? (Math.abs(turns.trailer) > 90 ? 'right' : 'left')
  const pose = (view, from = side) => onPose({ ...(from === 'right' ? otherSide(view) : { front: view.front, trailer: view.trailer }), elevation: view.elevation })
  const angleAt = (event) => {
    const box = plan.current.getBoundingClientRect()
    return Math.atan2(event.clientY - (box.top + box.height / 2), event.clientX - (box.left + box.width / 2)) * 180 / Math.PI
  }
  const start = (event) => {
    const part = event.target.closest('[data-part]')?.dataset.part
    if (!part || disabled) return
    event.preventDefault()
    plan.current.setPointerCapture(event.pointerId)
    drag.current = { part, at: angleAt(event), turn: turns[part] }
    setActive(part)
  }
  const move = (event) => {
    const grip = drag.current
    if (!grip) return
    onTurn(grip.part, Math.round(wrapAngle(grip.turn + angleAt(event) - grip.at)))
  }
  const end = () => { drag.current = null; setActive(null) }
  const folded = Math.round(Math.abs(camera.hitch ?? 0))

  return <section className="rig-turner">
    <h2>Front and trailer</h2>
    <p className="field__hint">Drag the front or the trailer to turn it. The other part stays where it is.</p>
    <svg ref={plan} className="rig-plan" viewBox="-12 -9.2 24 18.4" role="img" data-active={active}
      aria-label={`From above: the front shows its ${facing(turns.front)}, the trailer its ${facing(turns.trailer)}.`}
      onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      <Plan {...turns} />
      <text x="0" y="8.8">You</text>
    </svg>
    {PARTS.map(([part, label, action]) => <label key={part} className="field">
      <span className="field__label vehicles__value"><span>{label}</span><output>{Math.round(turns[part])}° · {facing(turns[part])}</output></span>
      <input type="range" min={-180} max={180} step={1} disabled={disabled} aria-label={action} value={Math.round(turns[part])}
        aria-valuetext={`${Math.round(turns[part])} degrees, ${facing(turns[part])}`} onChange={(event) => onTurn(part, Number(event.target.value))} />
    </label>)}
    <p className="field__hint" role="status">{folded >= HITCH_LIMIT ? `The coupling folds no further than ${HITCH_LIMIT}°.` : folded ? `Folded ${folded}° at the coupling.` : 'In line.'}</p>
    <div className="rig-views" role="group" aria-label="Arrangement">
      {RIG_VIEWS.map((view) => <button key={view.id} type="button" disabled={disabled} title={view.note} aria-pressed={chosen?.id === view.id} onClick={() => pose(view)}>
        <Icon {...(side === 'right' ? otherSide(view) : view)} /><span>{view.label}</span>
      </button>)}
    </div>
    <div className="mockup__row">
      <button type="button" className="button button--quiet button--small" disabled={disabled}
        onClick={() => onPose({ ...otherSide(turns), elevation: camera.elevation })}>See the {side === 'left' ? 'right' : 'left'} side</button>
      <button type="button" className="button button--quiet button--small" disabled={disabled || !folded} onClick={() => onTurn('trailer', turns.front)}>Straighten</button>
    </div>
  </section>
}
