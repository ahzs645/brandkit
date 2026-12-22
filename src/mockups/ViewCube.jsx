import { useEffect, useMemo, useRef, useState } from 'react'
import { CUBE_CELLS, cellBeside, cubeView, matchPresets, nearestCell, wrapAngle } from './camera-views.js'
import './camera-views.css'

const TURN = 1.1 // degrees a pixel of dragging turns the vehicle
const points = (polygon) => polygon.map((point) => point.map((value) => value.toFixed(4)).join(',')).join(' ')

/**
 * A small cube on the 3D stage that turns with the vehicle: drag it to orbit, press a face, an
 * edge or a corner to look from there. It is an SVG drawn from the camera's angles, so it works
 * the same over WebGL and over the software renderer. To a keyboard or a screen reader it is one
 * set of radio buttons: arrow keys go round the vehicle and up to the view from above.
 *
 * `camera` is the editor's camera when it comes to rest; `turned.current` is set to a function
 * the editor calls with every frame's camera, so only the cube is drawn again while orbiting.
 */
export const ViewCube = ({ camera, turned, disabled, onAim, onDrag }) => {
  const [live, setLive] = useState(null)
  const drag = useRef(null)
  const svg = useRef(null)
  useEffect(() => {
    turned.current = ({ azimuth, elevation, fov }) => setLive((now) =>
      now?.azimuth === azimuth && now.elevation === elevation && now.fov === fov ? now : { azimuth, elevation, fov })
    return () => { turned.current = null }
  }, [turned])
  useEffect(() => { if (camera?.projection === 'perspective') turned.current?.(camera) }, [camera?.azimuth, camera?.elevation, camera?.fov])
  const faces = useMemo(() => live ? cubeView(live) : [], [live])
  if (camera?.projection !== 'perspective' || !live) return null

  const shown = matchPresets(live)
  const at = nearestCell(live)
  const aim = ({ azimuth, elevation }) => { if (!disabled) onAim({ azimuth, elevation }) }
  const down = (event) => {
    if (disabled || drag.current || event.button !== 0) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, azimuth: live.azimuth, elevation: live.elevation, cell: event.target.closest('[data-cell]')?.dataset.cell, moved: false }
    svg.current.setPointerCapture(event.pointerId)
  }
  const move = (event) => {
    const from = drag.current
    if (from?.id !== event.pointerId) return
    const dx = event.clientX - from.x, dy = event.clientY - from.y
    if (!from.moved && Math.hypot(dx, dy) < 5) return
    from.moved = true
    // Just short of straight down, where the direction would be lost.
    onDrag({ azimuth: wrapAngle(from.azimuth - dx * TURN), elevation: Math.max(0, Math.min(89.9, from.elevation + dy * TURN)) }, { live: true })
  }
  const up = (event) => {
    const from = drag.current
    if (from?.id !== event.pointerId) return
    drag.current = null
    if (from.moved) onDrag({})
    else if (event.type === 'pointerup' && from.cell) aim(CUBE_CELLS.find((cell) => cell.id === from.cell))
  }
  const key = (event) => {
    const next = event.key === ' ' || event.key === 'Enter' ? at : cellBeside(at.id, event.key, live.azimuth)
    if (!next || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    if (next !== at || !shownCell(next)) aim(next)
    svg.current.querySelector(`[data-cell="${next.id}"]`)?.focus()
  }
  const shownCell = (cell) => shown.direction === cell.direction && shown.height === cell.height
  const polygons = Object.fromEntries(CUBE_CELLS.map((cell) => [cell.id, faces.flatMap((face) => face.cells.filter((item) => item.id === cell.id).flatMap((item) => item.polygons))]))

  return <svg ref={svg} className="view-cube" viewBox="-1.06 -1.06 2.12 2.12" role="radiogroup" aria-label="View cube: look from" aria-disabled={disabled}
    onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
    {faces.map((face) => <polygon key={face.id} className="view-cube__face" points={points(face.outline)} style={{ '--facing': face.facing }} />)}
    {CUBE_CELLS.map((cell) => <g key={cell.id} className="view-cube__cell" role="radio" aria-label={cell.label} aria-checked={shownCell(cell)} data-cell={cell.id}
      tabIndex={cell.id === at.id && !disabled ? 0 : -1} onClick={(event) => { if (!event.detail) aim(cell) }}>
      <title>{cell.label}</title>
      {polygons[cell.id].map((polygon, index) => <polygon key={index} points={points(polygon)} />)}
    </g>)}
    {faces.map((face) => <text key={face.id} className="view-cube__name" aria-hidden="true" transform={`matrix(${face.matrix.join(' ')})`} opacity={Math.min(1, face.facing * 2.4)}>{face.label}</text>)}
  </svg>
}
