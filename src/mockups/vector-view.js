// The flat vector drawing as something to look at and edit (VectorStage.jsx): where a mark sits on
// a drawn side, what dragging it means in metres on the vehicle, and the part of the drawing on
// screen. Plain numbers, without three.js, so the page and the tests can both use it.
//
// A drawn side is `{ name, x, y, width, height, density, u, v, n, centre }`: its corner in the
// drawing, its size, pixels a metre, the vehicle's axes along (`u`) and up (`v`) the paper and
// out of it (`n`), and the coordinates along `u` and `v` at its middle.

import { nearestDirection, wrapAngle } from './camera-views.js'

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const degrees = (radians) => radians * 180 / Math.PI

/** Whether a panel is drawn on this side: it has to face straight out of the paper. */
export const facesSide = (side, area) => dot(area.normal, side.n) >= 0.99

/** Where artwork lies in the drawing: its middle, its size and its turn clockwise. */
export const markBox = (side, area, { u, v, width, rotation }, aspect) => {
  const at = [0, 1, 2].map((i) => area.origin[i] + area.uAxis[i] * u + area.vAxis[i] * v)
  return {
    x: (side.x ?? 0) + side.width / 2 + (dot(at, side.u) - side.centre[0]) * side.density,
    y: (side.y ?? 0) + side.height / 2 - (dot(at, side.v) - side.centre[1]) * side.density,
    width: width * side.density,
    height: width * side.density / aspect,
    angle: -rotation - degrees(Math.atan2(dot(area.uAxis, side.v), dot(area.uAxis, side.u)))
  }
}

/** The panel itself, drawn the same way. */
export const areaBox = (side, area) => markBox(side, area, { u: 0, v: 0, width: area.width, rotation: 0 }, area.width / area.height)

/** A placement moved by a distance in the drawing. */
export const movePlacement = (side, area, placement, dx, dy) => {
  const moved = [0, 1, 2].map((i) => (side.u[i] * dx - side.v[i] * dy) / side.density)
  return { ...placement, u: placement.u + dot(moved, area.uAxis), v: placement.v + dot(moved, area.vAxis) }
}

/** A placement resized and turned by dragging a handle from one point to another around its middle. */
export const pullPlacement = (box, placement, from, to) => ({
  ...placement, width: placement.width * Math.hypot(to.x - box.x, to.y - box.y) / Math.max(1e-6, Math.hypot(from.x - box.x, from.y - box.y))
})
export const turnPlacement = (box, placement, from, to, step = 0) => {
  const turned = degrees(Math.atan2(to.y - box.y, to.x - box.x) - Math.atan2(from.y - box.y, from.x - box.x))
  const rotation = placement.rotation - turned
  return { ...placement, rotation: step ? Math.round(rotation / step) * step : rotation }
}

/** The side of the vehicle a camera sees most of: the left while a vehicle loads and there is none. */
export const sideSeen = (camera) => {
  const { azimuth = 0, elevation = 0 } = camera ?? {}
  if (elevation > 60) return 'top'
  const { id } = nearestDirection(azimuth)
  return id === 'front' || id === 'rear' ? id : id.split('-').at(-1)
}
/** And the camera that looks straight at a side. */
export const SIDE_CAMERA = Object.freeze({
  left: { azimuth: 0, elevation: 0 }, right: { azimuth: 180, elevation: 0 },
  front: { azimuth: -90, elevation: 0 }, rear: { azimuth: 90, elevation: 0 }, top: { azimuth: 0, elevation: 89.9 }
})

// --- What is on screen -----------------------------------------------------------------------

/** The window that shows all of a box in the drawing, with room above and below for the controls. */
export const fitWindow = ({ x = 0, y = 0, width, height }, stage) => {
  const scale = Math.max(width / stage.width / 0.86, height / stage.height / 0.8)
  const across = stage.width * scale, down = stage.height * scale
  return { x: x + (width - across) / 2, y: y + (height - down) / 2, width: across, height: down }
}
/** The share of the stage the vehicle itself takes up then: a side has a 10 pixel margin. */
export const drawnSize = (side, stage) => {
  const window = fitWindow(side, stage)
  return Math.max((side.width - 20) / window.width, (side.height - 20) / window.height)
}
/** Closer by `factor` around a point that stays where it is, from a quarter of the fit to 60 times. */
export const zoomWindow = (window, fit, factor, at = { x: window.x + window.width / 2, y: window.y + window.height / 2 }) => {
  const width = Math.min(fit.width * 4, Math.max(fit.width / 60, window.width / factor))
  const k = width / window.width
  return { x: at.x - (at.x - window.x) * k, y: at.y - (at.y - window.y) * k, width, height: window.height * k }
}

// --- From the drawing to 3D and back ---------------------------------------------------------

/**
 * The cameras between two, at `t` from 0 to 1, each `{ x, y, z, azimuth, elevation, distance, fov }`
 * and any other numbers they share. It turns the shorter way, and the size in the picture changes
 * evenly: a longer lens has to stand further back for the same size.
 */
export const swingPose = (from, to) => {
  const turn = wrapAngle(to.azimuth - from.azimuth)
  const tangent = (fov) => Math.tan(fov * Math.PI / 360)
  const scale = (pose) => 1 / (pose.distance * tangent(pose.fov))
  return (t) => {
    const pose = { ...from }
    for (const key of Object.keys(from)) if (typeof from[key] === 'number' && typeof to[key] === 'number') pose[key] = from[key] + (to[key] - from[key]) * t
    pose.azimuth = from.azimuth + turn * t
    pose.distance = 1 / ((scale(from) + (scale(to) - scale(from)) * t) * tangent(pose.fov))
    return pose
  }
}

export const noMotion = () => Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

/**
 * Runs a swing: `move(t)` for each frame, then `cover()` if there is one, then `done()`, once, also
 * when it is cut short. Returns `{ over, end }`: a promise, and the way to cut it short.
 */
export const playSwing = ({ move, cover, done, duration = 620 }) => {
  let ended = false
  let end
  const over = new Promise((resolve) => { end = () => { if (!ended) { ended = true; done(); resolve() } } })
  let start = null
  const step = (now) => {
    if (ended) return
    start ??= now
    const t = Math.min(1, (now - start) / duration)
    move(t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2)
    if (t < 1) requestAnimationFrame(step)
    else Promise.resolve(cover?.()).then(end, end)
  }
  move(0)
  requestAnimationFrame(step)
  return { over, end }
}
