// Where the vehicle is seen from: named directions, heights and lenses, the framing that keeps
// the vehicle the same size when any of them changes, and the shape of the view cube
// (ViewCube.jsx). Plain numbers, without three.js, so the page and the tests can both use it.
//
// Vehicles face -x with their left side towards +z. A camera is the editor's own
// `snap.camera`: azimuth 0 looks at the left side, -90 at the front, 90 at the rear and 180 at
// the right side; elevation 0 is level with the target and 90 is straight above it.

const toRadians = (degrees) => degrees * Math.PI / 180
const toDegrees = (radians) => radians * 180 / Math.PI
const clamp = (value, low, high) => Math.min(high, Math.max(low, value))

export const DIRECTIONS = Object.freeze([
  { id: 'front-left', label: 'Front left', azimuth: -45 },
  { id: 'left', label: 'Left', azimuth: 0 },
  { id: 'rear-left', label: 'Rear left', azimuth: 45 },
  { id: 'rear', label: 'Rear', azimuth: 90 },
  { id: 'rear-right', label: 'Rear right', azimuth: 135 },
  { id: 'right', label: 'Right', azimuth: 180 },
  { id: 'front-right', label: 'Front right', azimuth: -135 },
  { id: 'front', label: 'Front', azimuth: -90 }
])

export const HEIGHTS = Object.freeze([
  { id: 'eye', label: 'Eye level', elevation: 4, title: 'Someone standing beside the vehicle' },
  { id: 'raised', label: 'Raised', elevation: 18, title: 'From a step ladder or a loading dock' },
  { id: 'high', label: 'High', elevation: 40, title: 'From a first-floor window: shows the roof' }
])

/** Straight above, with the vehicle lying across the picture. */
export const ABOVE = Object.freeze({ id: 'above', label: 'Above', azimuth: 0, elevation: 90 })

// Focal lengths on a full-frame camera, whose picture is 24 mm high. 135 mm is the longest that
// stays inside the 10° field of view a saved mockup may have.
const FRAME_HEIGHT = 24
export const fovOf = (focalLength) => toDegrees(2 * Math.atan(FRAME_HEIGHT / 2 / focalLength))
export const focalLengthOf = (fov) => FRAME_HEIGHT / 2 / Math.tan(toRadians(fov) / 2)
export const LENSES = Object.freeze([
  { mm: 24, title: 'Wide: strong perspective, close to the vehicle' },
  { mm: 35, title: 'Slightly wide' },
  { mm: 50, title: 'Normal' },
  { mm: 85, title: 'Short telephoto: calm proportions' },
  { mm: 135, title: 'Long: almost parallel, from far away' }
])

/** The field of view every view starts with, and how far back a lens stands compared with it. */
export const START_FOV = 33
export const lensReach = (fov) => Math.tan(toRadians(START_FOV) / 2) / Math.tan(toRadians(fov) / 2)

/** The camera distances offered for a vehicle `scale` times a 4.7 m car. The usual range, wider
 *  for a lens that has to stand closer or further back to show the same picture. */
export const distanceRange = (fov, scale = 1) => {
  const reach = lensReach(fov)
  return { min: 4.5 * scale * Math.min(1, reach), max: 14 * scale * Math.max(1, reach) }
}

/** An angle between -180 (excluded) and 180. */
export const wrapAngle = (degrees) => {
  const turn = ((degrees % 360) + 360) % 360
  return turn > 180 ? turn - 360 : turn
}
const apart = (a, b) => Math.abs(wrapAngle(a - b))

/** The camera's own axes in the world: right, up and towards the camera from its target. */
export const cameraAxes = (azimuth, elevation) => {
  const a = toRadians(azimuth), e = toRadians(elevation)
  return {
    right: [Math.cos(a), 0, -Math.sin(a)],
    up: [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)],
    out: [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)]
  }
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

/** The eight corners of a box. */
export const boxPoints = ({ min, max }) => [0, 1, 2, 3, 4, 5, 6, 7].map((n) => [0, 1, 2].map((axis) => (n >> axis & 1 ? max : min)[axis]))

// Each of the vehicle's points from the target: how far towards the camera it is, and how far
// across and up the frame it sits for each metre between it and the camera.
const framePoints = ({ x, y, z, azimuth, elevation, fov, aspect }, points) => {
  const { right, up, out } = cameraAxes(azimuth, elevation)
  const tangent = Math.tan(toRadians(fov) / 2)
  return points.map((point) => {
    const from = [point[0] - x, point[1] - y, point[2] - z]
    return { depth: dot(from, out), across: dot(from, right) / tangent / aspect, up: dot(from, up) / tangent }
  })
}
const frame = (points, distance) => {
  const across = [Infinity, -Infinity], up = [Infinity, -Infinity]
  for (const point of points) {
    const away = distance - point.depth
    if (away <= 0) return { size: Infinity, edge: Infinity }
    for (const [range, value] of [[across, point.across / away], [up, point.up / away]]) {
      range[0] = Math.min(range[0], value)
      range[1] = Math.max(range[1], value)
    }
  }
  return { size: Math.max(across[1] - across[0], up[1] - up[0]) / 2, edge: Math.max(...[...across, ...up].map(Math.abs)) }
}

/**
 * The vehicle in the picture, from points around it as `[x, y, z]`: `size` is the share of the frame's width or height it takes up,
 * whichever is more, and `edge` how far from the middle it reaches (more than 1 is cropped).
 */
export const frameOf = (camera, points) => frame(framePoints(camera, points), camera.distance)

/** The distance at which the vehicle has this size in the picture; further back where that would crop it. */
export const distanceFor = (camera, points, size) => {
  const seen = framePoints(camera, points)
  let near = seen.reduce((most, { depth }) => Math.max(most, depth), 0), far = near + 1
  const tooBig = (distance) => { const now = frame(seen, distance); return now.size > size || now.edge > 1 }
  while (tooBig(far) && far < 1e5) far = near + (far - near) * 2
  for (let step = 0; step < 50; step++) {
    const middle = (near + far) / 2
    if (tooBig(middle)) near = middle
    else far = middle
  }
  return far
}

// How far a vehicle may reach and still count as shown whole: some views crop a bumper slightly.
const WHOLE = 1.05

/**
 * The camera after a change of direction, height or lens, as a patch for `adjustCamera`. The
 * vehicle keeps its size in the picture. Once zoomed in past its edges, what is at the target
 * keeps its size instead. The target, the trailer and everything on the vehicle stay as they are.
 */
export const aimCamera = (camera, { azimuth = camera.azimuth, elevation = camera.elevation, fov = camera.fov }, points) => {
  const next = { azimuth: wrapAngle(azimuth), elevation: clamp(elevation, 0, 90), fov }
  const now = points?.length && frameOf(camera, points)
  const distance = now?.edge <= WHOLE
    ? distanceFor({ ...camera, ...next }, points, now.size)
    : camera.distance * lensReach(fov) / lensReach(camera.fov)
  return { ...next, distance }
}

// --- Naming a camera -------------------------------------------------------------------------

const nearest = (items, distance) => items.reduce((best, item) => distance(item) < distance(best) ? item : best)
export const nearestDirection = (azimuth) => nearest(DIRECTIONS, (item) => apart(item.azimuth, azimuth))
export const nearestHeight = (elevation) => nearest([...HEIGHTS, ABOVE], (item) => Math.abs(item.elevation - elevation))

/** The presets a camera is exactly on, each null when it is somewhere in between. */
export const matchPresets = ({ azimuth, elevation, fov }) => {
  const above = elevation > ABOVE.elevation - 0.5
  const direction = nearestDirection(azimuth), height = nearestHeight(elevation), mm = focalLengthOf(fov)
  return {
    direction: above ? ABOVE.id : apart(direction.azimuth, azimuth) < 0.5 ? direction.id : null,
    height: above ? ABOVE.id : Math.abs(height.elevation - elevation) < 0.5 ? height.id : null,
    lens: LENSES.find((lens) => Math.abs(lens.mm - mm) < 0.5)?.mm ?? null
  }
}

/** A camera in words: "Front left, raised, 41 mm lens". */
export const describeCamera = ({ azimuth, elevation, fov }) => {
  const height = nearestHeight(elevation)
  const place = height.id === ABOVE.id ? ABOVE.label : `${nearestDirection(azimuth).label}, ${height.label.toLowerCase()}`
  return `${place}, ${Math.round(focalLengthOf(fov))} mm lens`
}

/** The stage's own view button a camera belongs to, so the right one stays pressed. */
export const viewFor = ({ azimuth, elevation }) => {
  if (elevation > 80) return 'hood'
  if (elevation > 10) return 'angle'
  return { left: 'side', right: 'opposite', front: 'front', rear: 'rear' }[matchPresets({ azimuth, elevation, fov: START_FOV }).direction] ?? 'angle'
}

// --- The view cube ---------------------------------------------------------------------------

// A cube from -1 to 1. Each face looks out along `n` and is read with `u` to the right and `v` up.
const CUBE_FACES = [
  { id: 'left', n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { id: 'rear', n: [1, 0, 0], u: [0, 0, -1], v: [0, 1, 0] },
  { id: 'right', n: [0, 0, -1], u: [-1, 0, 0], v: [0, 1, 0] },
  { id: 'front', n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { id: 'above', n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, -1] }
]
// Where a face's middle ends and its edges begin. The camera never goes under the ground, so the
// bottom edges belong to the eye-level views.
const EDGE = 0.46
const BANDS = [[-1, -EDGE], [-EDGE, EDGE], [EDGE, 1]]

const cellId = (direction, height) => direction === ABOVE.id ? ABOVE.id : `${direction}-${height}`

/** The cube's 17 places to look from: eight directions at eye level, eight high, and above. */
export const CUBE_CELLS = Object.freeze([
  ...['eye', 'high'].flatMap((id) => {
    const height = HEIGHTS.find((item) => item.id === id)
    return DIRECTIONS.map((direction) => ({ id: cellId(direction.id, id), direction: direction.id, height: id, label: `${direction.label}, ${height.label.toLowerCase()}`, azimuth: direction.azimuth, elevation: height.elevation }))
  }),
  { ...ABOVE, direction: ABOVE.id, height: ABOVE.id }
])
const cell = (id) => CUBE_CELLS.find((item) => item.id === id)

/** The cell nearest to a camera: the one the keyboard starts from. */
export const nearestCell = ({ azimuth, elevation }) => {
  const height = nearest([...HEIGHTS.filter((item) => item.id !== 'raised'), ABOVE], (item) => Math.abs(item.elevation - elevation))
  return cell(cellId(height.id === ABOVE.id ? ABOVE.id : nearestDirection(azimuth).id, height.id))
}

/** The cell an arrow key moves to: along the row, or between eye level, high and above. */
export const cellBeside = (id, key, azimuth = 0) => {
  const from = cell(id)
  const along = { ArrowRight: 1, ArrowLeft: -1 }[key]
  if (along) {
    if (from.id === ABOVE.id) return from
    const index = DIRECTIONS.findIndex((item) => item.id === from.direction)
    return cell(cellId(DIRECTIONS[(index + along + DIRECTIONS.length) % DIRECTIONS.length].id, from.height))
  }
  if (key === 'ArrowUp') return from.height === 'eye' ? cell(cellId(from.direction, 'high')) : cell(ABOVE.id)
  if (key === 'ArrowDown') return from.id === ABOVE.id ? cell(cellId(nearestDirection(azimuth).id, 'high')) : cell(cellId(from.direction, 'eye'))
  return null
}

const faceAzimuth = (id) => DIRECTIONS.find((item) => item.id === id).azimuth
const add = (n, u, v, a, b) => [0, 1, 2].map((i) => n[i] + u[i] * a + v[i] * b)

/**
 * The cube as this camera sees it, in a square from -1 to 1 with y down: the faces turned to the
 * camera, each with the cells on it as polygons and a matrix that lays its name on the surface.
 */
export const cubeView = ({ azimuth, elevation }) => {
  const { right, up, out } = cameraAxes(azimuth, elevation)
  const scale = 1 / Math.sqrt(3) // a corner pointing at the camera still fits
  const flat = (point) => [dot(point, right) * scale, -dot(point, up) * scale]
  return CUBE_FACES.filter(({ n }) => dot(n, out) > 0.02).map(({ id, n, u, v }) => {
    const cells = new Map()
    BANDS.forEach(([u0, u1], column) => BANDS.forEach(([v0, v1], row) => {
      let target
      if (id === ABOVE.id) {
        // The top is read with the front at the left and the left side below.
        target = column === 1 && row === 1 ? ABOVE.id
          : cellId(nearestDirection(toDegrees(Math.atan2(column - 1, 1 - row))).id, 'high')
      } else target = cellId(nearestDirection(faceAzimuth(id) + (column - 1) * 45).id, row === 2 ? 'high' : 'eye')
      const polygon = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([a, b]) => flat(add(n, u, v, a, b)))
      cells.set(target, [...(cells.get(target) ?? []), polygon])
    }))
    return {
      id, label: id === ABOVE.id ? ABOVE.label : DIRECTIONS.find((item) => item.id === id).label,
      facing: dot(n, out),
      outline: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => flat(add(n, u, v, a, b))),
      cells: [...cells].map(([target, polygons]) => ({ id: target, polygons })),
      // Text runs along u with its own y pointing down, against v.
      matrix: [...flat(u), ...flat(v).map((value) => -value), ...flat(n)]
    }
  })
}
