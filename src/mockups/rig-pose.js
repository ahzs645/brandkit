// Turning a tractor against its trailer. The camera stores one turn (`azimuth`) and the angle at
// the coupling (`hitch`); people think of the two parts. Here each part has its own turn, read
// the same way as the camera's: 0° shows that part's left side, −90° its front, 90° its rear and
// 180° its right side. No Three.js, so Node's tests can check the arithmetic.

/** How far the trailer can fold either way, in degrees. */
export const HITCH_LIMIT = 65
/** The coupling, in metres behind the tractor's front bumper on a rig 15.18 m long. */
export const KINGPIN = 4.07
export const RIG_LENGTH = 15.18

const rad = (degrees) => degrees * Math.PI / 180
/** The same direction, within (−180, 180]. */
export const wrapAngle = (degrees) => {
  const turn = ((degrees % 360) + 360) % 360
  return turn > 180 ? turn - 360 : turn
}
const limit = (value) => Math.max(-HITCH_LIMIT, Math.min(HITCH_LIMIT, value))
/** Where the coupling is in the studio, whose vehicles are centred on their length. */
export const pivotX = (length = RIG_LENGTH) => (KINGPIN - RIG_LENGTH / 2) * (length / RIG_LENGTH)

/** How each part is turned towards the viewer. */
export const partTurns = ({ azimuth = 0, hitch = 0 } = {}) => ({ front: wrapAngle(azimuth), trailer: wrapAngle(azimuth + hitch) })

/** Turns the point the camera sees with the trailer, around the coupling. */
const around = ({ x, z }, degrees, pivot) => {
  const [c, s] = [Math.cos(rad(degrees)), Math.sin(rad(degrees))]
  const dx = x - pivot
  return { x: pivot + dx * c + z * s, z: -dx * s + z * c }
}

/**
 * The camera change that turns one part to `angle` and leaves the other where it is on screen.
 * The parts stay within the coupling's limit of each other.
 */
export const turnPart = (camera, part, angle, length = RIG_LENGTH) => {
  const { azimuth, hitch = 0, x = 0, z = 0 } = camera
  // The short way round from where the part is, so pushing past the limit stays at that limit.
  const turned = wrapAngle(angle - partTurns(camera)[part])
  if (part === 'trailer') return { hitch: limit(hitch + turned) }
  // The trailer keeps its place, so the viewer moves with it and the tractor turns beneath.
  const next = limit(hitch - turned)
  const delta = hitch - next
  return { azimuth: wrapAngle(azimuth + delta), hitch: next, ...around({ x, z }, delta, pivotX(length)) }
}

/** Both parts at once, from a preset. `trailer` gives way where the coupling cannot fold so far. */
export const poseRig = ({ front, trailer }) => ({ azimuth: wrapAngle(front), hitch: limit(wrapAngle(trailer - front)) })

/** The same arrangement seen from the other side of the road. */
export const otherSide = ({ front, trailer }) => ({ front: wrapAngle(180 - front), trailer: wrapAngle(180 - trailer) })

/** Ready-made arrangements, seen from the left. */
export const RIG_VIEWS = Object.freeze([
  { id: 'side', label: 'Side on', note: 'Both parts in line, from the side', front: 0, trailer: 0, elevation: 6 },
  { id: 'front-quarter', label: 'Front three-quarter', note: 'In line, from ahead', front: -40, trailer: -40, elevation: 12 },
  { id: 'rear-quarter', label: 'Rear three-quarter', note: 'In line, from behind', front: 40, trailer: 40, elevation: 12 },
  { id: 'head-on', label: 'Cab facing you', note: 'The cab head on, the trailer angled behind it', front: -85, trailer: -35, elevation: 8 },
  { id: 'front-turned', label: 'Front turned to you', note: 'The trailer side on, the cab turned towards you', front: -50, trailer: -5, elevation: 10 },
  { id: 'front-away', label: 'Front turned away', note: 'The trailer side on, the cab turned from you', front: 40, trailer: 0, elevation: 10 },
  { id: 'trailer-back', label: 'Trailer trailing away', note: 'The cab side on, the trailer folded behind it', front: -10, trailer: -55, elevation: 12 },
  { id: 'trailer-doors', label: 'Trailer doors to you', note: 'The cab side on, the rear doors turned towards you', front: 0, trailer: 50, elevation: 12 }
].map(Object.freeze))

/** Which arrangement this camera is on, and from which side, or null. */
export const matchRigView = (camera) => {
  const turns = partTurns(camera)
  const near = (a, b) => Math.abs(wrapAngle(a - b)) < 0.6
  for (const side of ['left', 'right']) {
    for (const view of RIG_VIEWS) {
      const goal = side === 'left' ? view : otherSide(view)
      if (near(turns.front, goal.front) && near(turns.trailer, goal.trailer)) return { id: view.id, side }
    }
  }
  return null
}

/** Where each part stands on the ground: its centre, length and turn, for the shadow under it. */
export const rigFootprints = (length, hitch) => {
  const scale = length / RIG_LENGTH
  const half = length / 2
  const start = -half + 2.98 * scale
  const centre = around({ x: (start + half) / 2, z: 0 }, -hitch, pivotX(length))
  return {
    tractor: { x: -half + 2.675 * scale, z: 0, length: 5.35 * scale, turn: 0 },
    trailer: { ...centre, length: half - start, turn: -hitch }
  }
}

/** The corners of a coupled rig's two boxes with the trailer folded: what the camera must hold. */
export const rigCorners = ({ length, width, height }, hitch) => {
  const pivot = pivotX(length)
  const half = length / 2
  const scale = length / RIG_LENGTH
  const box = (from, to, top) => [from, to].flatMap((x) => [0, top].flatMap((y) => [-width / 2, width / 2].map((z) => [x, y, z])))
  const tractor = box(-half, -half + 5.35 * scale, height * 0.72)
  const trailer = box(-half + 2.98 * scale, half, height).map(([x, y, z]) => {
    const p = around({ x, z }, -hitch, pivot)
    return [p.x, y, p.z]
  })
  return [...tractor, ...trailer]
}
