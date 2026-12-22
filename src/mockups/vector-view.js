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

/** A point in the drawing as metres from the middle of a panel. */
export const pointOnArea = (side, area, { x, y }) => {
  const box = areaBox(side, area)
  const { u, v } = movePlacement(side, area, { u: 0, v: 0 }, x - box.x, y - box.y)
  return { u, v }
}
const holdTo = (area, { u, v }) => ({ u: Math.max(-area.width / 2, Math.min(area.width / 2, u)), v: Math.max(-area.height / 2, Math.min(area.height / 2, v)) })
/** The placement an edge is pulled to, as far as the panel goes: one side of the box moves and the others stay. */
export const stretchPlacement = (side, area, placement, aspect, [ex, ey], pointer) => {
  const to = markBox(side, area, { ...holdTo(area, pointOnArea(side, area, pointer)), width: 0, rotation: 0 }, 1)
  const box = markBox(side, area, placement, aspect)
  const turn = box.angle * Math.PI / 180, cos = Math.cos(turn), sin = Math.sin(turn)
  const across = (to.x - box.x) * cos + (to.y - box.y) * sin, down = (to.y - box.y) * cos - (to.x - box.x) * sin
  const least = Math.min(box.width, box.height, 0.02 * side.density)
  let { width, height } = box
  if (ex) width = Math.min(height * 20, Math.max(height / 10, least, ex * across + box.width / 2))
  if (ey) height = Math.min(width * 10, Math.max(width / 20, least, ey * down + box.height / 2))
  const dx = ex * (width - box.width) / 2, dy = ey * (height - box.height) / 2
  return { placement: { ...movePlacement(side, area, placement, dx * cos - dy * sin, dx * sin + dy * cos), width: width / side.density }, aspect: width / height }
}

const holds = (area, { u, v }) => Math.abs(u) <= area.width / 2 && Math.abs(v) <= area.height / 2
/** The panel a drawing starts on: the biggest one there, so there is the most room to draw. */
export const groundAt = (grounds, point) => grounds.filter(({ side, area }) => holds(area, pointOnArea(side, area, point)))
  .sort((a, b) => b.area.width * b.area.height - a.area.width * a.area.height)[0] ?? null

/**
 * What a drag from one point to another draws on a panel: `{ placement, aspect }`, in metres. A
 * `line` runs between the points; a `box` spans them (`square` keeps it even); `words` start where
 * the drag did and are as wide as it, `aspect` being theirs. A tap draws it at a usual size.
 */
export const drawnPlacement = (area, from, to, { as = 'box', aspect = 1.6, square = false, tapped = false } = {}) => {
  const a = holdTo(area, from)
  if (tapped) {
    const width = Math.min(area.width * 0.35, area.height * 0.6 * aspect)
    return { placement: { ...a, width, rotation: 0 }, aspect }
  }
  let b = holdTo(area, to)
  if (as === 'line') {
    const width = Math.hypot(b.u - a.u, b.v - a.v)
    let rotation = degrees(Math.atan2(b.v - a.v, b.u - a.u))
    if (square) rotation = Math.round(rotation / 15) * 15
    return { placement: { u: a.u + Math.cos(rotation * Math.PI / 180) * width / 2, v: a.v + Math.sin(rotation * Math.PI / 180) * width / 2, width, rotation }, aspect }
  }
  let width = Math.abs(b.u - a.u), height = Math.abs(b.v - a.v)
  if (square) { width = height = Math.min(Math.max(width, height), area.width / 2 + Math.sign(b.u - a.u) * -a.u, area.height / 2 + Math.sign(b.v - a.v) * -a.v) }
  if (as === 'words') height = width / aspect
  else { height = Math.max(height, width / 20); width = Math.max(width, height / 10) }
  b = { u: a.u + (Math.sign(b.u - a.u) || 1) * width, v: a.v + (Math.sign(b.v - a.v) || -1) * height }
  return { placement: { u: (a.u + b.u) / 2, v: (a.v + b.v) / 2, width, rotation: 0 }, aspect: width / height }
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
