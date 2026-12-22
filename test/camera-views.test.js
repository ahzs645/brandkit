import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import {
  ABOVE, CUBE_CELLS, DIRECTIONS, HEIGHTS, LENSES, START_FOV, aimCamera, boxPoints, cameraAxes, cellBeside, cubeView, describeCamera, distanceFor, distanceRange,
  focalLengthOf, fovOf, frameOf, matchPresets, nearestCell, viewFor, wrapAngle
} from '../src/mockups/camera-views.js'
import { vehicleCamera } from '../src/mockups/vehicle-layout.js'

const pickup = boxPoints({ min: [-2.85, 0, -1.16], max: [2.85, 1.96, 1.16] })
const truck = boxPoints({ min: [-10, 0, -1.3], max: [10, 4.1, 1.3] })
const start = { projection: 'perspective', view: 'angle', x: 0, y: 1, z: 0, azimuth: -40, elevation: 12.6, fov: START_FOV, aspect: 1.6, distance: 10 }
const close = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b}`)

// three.js's own camera, to hold the plain maths to what is drawn.
const threeCamera = ({ x, y, z, azimuth, elevation, distance, fov, aspect }) => {
  const camera = new THREE.PerspectiveCamera(fov, aspect, 0.05, 1000)
  const target = new THREE.Vector3(x, y, z)
  camera.position.setFromSphericalCoords(distance, THREE.MathUtils.degToRad(90 - elevation), THREE.MathUtils.degToRad(azimuth)).add(target)
  camera.lookAt(target)
  camera.updateMatrixWorld(true)
  return camera
}

test('the camera’s axes and the vehicle’s size in the picture are three.js’s', () => {
  for (const pose of [start, { ...start, azimuth: 130, elevation: 60, x: 0.6, distance: 14 }]) {
    const camera = threeCamera(pose), { right, up, out } = cameraAxes(pose.azimuth, pose.elevation), e = camera.matrixWorld.elements
    ;[...right, ...up, ...out].forEach((value, i) => close(value, e[i < 3 ? i : i < 6 ? i + 1 : i + 2]))
    const xs = [], ys = []
    for (const point of pickup) {
      const p = new THREE.Vector3(...point).project(camera)
      xs.push(p.x)
      ys.push(p.y)
    }
    const { size, edge } = frameOf(pose, pickup)
    close(size, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2)
    close(edge, Math.max(...[...xs, ...ys].map(Math.abs)))
  }
})

test('focal lengths are a full-frame camera’s, and every lens fits a saved mockup', () => {
  close(fovOf(24), 53.13, 0.01)
  close(focalLengthOf(fovOf(85)), 85)
  assert.deepEqual(LENSES.map(({ mm }) => mm), [24, 35, 50, 85, 135])
  for (const { mm } of LENSES) assert.equal(vehicleCamera({ ...start, fov: fovOf(mm) }).fov, fovOf(mm))
})

test('a change of lens, direction or height keeps the vehicle its size in the picture', () => {
  for (const points of [pickup, truck]) for (const aspect of [1.6, 1.1]) {
    let camera = { ...start, aspect }
    camera.distance = distanceFor(camera, points, 0.66)
    const { size } = frameOf(camera, points)
    for (const change of [...LENSES.map(({ mm }) => ({ fov: fovOf(mm) })), ...DIRECTIONS.map(({ azimuth }) => ({ azimuth })), ...HEIGHTS.map(({ elevation }) => ({ elevation })), { azimuth: ABOVE.azimuth, elevation: 90 }, { azimuth: -45, elevation: 18, fov: START_FOV }]) {
      const patch = aimCamera(camera, change, points)
      assert.deepEqual(Object.keys(patch).sort(), ['azimuth', 'distance', 'elevation', 'fov'], 'the target and the trailer are left alone')
      camera = { ...camera, ...patch }
      close(frameOf(camera, points).size, size, 1e-3)
      assert.ok(frameOf(camera, points).edge <= 1)
    }
  }
})

test('zoomed in on a detail, what is at the target keeps its size', () => {
  const camera = { ...start, distance: 4 }
  assert.ok(frameOf(camera, pickup).edge > 1)
  assert.equal(aimCamera(camera, { azimuth: 45 }, pickup).distance, 4)
  const { fov, distance } = aimCamera(camera, { fov: fovOf(85) }, pickup)
  close(distance * Math.tan(fov * Math.PI / 360), 4 * Math.tan(START_FOV * Math.PI / 360))
})

test('a vehicle that would be cropped moves further back instead', () => {
  const camera = { ...start, fov: fovOf(24), x: 2 }
  const distance = distanceFor(camera, pickup, 0.98)
  close(frameOf({ ...camera, distance }, pickup).edge, 1, 1e-6)
})

test('the exact distance keeps its range for the usual lens, and follows a wide or a long one', () => {
  assert.deepEqual(distanceRange(START_FOV, 2), { min: 9, max: 28 })
  assert.ok(distanceRange(fovOf(24)).min < 3 && distanceRange(fovOf(24)).max === 14)
  assert.ok(distanceRange(fovOf(135)).max > 40 && distanceRange(fovOf(135)).min === 4.5)
})

test('cameras are named, and only an exact preset is marked', () => {
  assert.equal(wrapAngle(540), 180)
  assert.equal(wrapAngle(-190), 170)
  assert.equal(describeCamera({ azimuth: -40, elevation: 12.6, fov: 33 }), 'Front left, raised, 41 mm lens')
  assert.equal(describeCamera({ azimuth: 12, elevation: 89.9, fov: fovOf(50) }), 'Above, 50 mm lens')
  assert.deepEqual(matchPresets({ azimuth: -180, elevation: 40, fov: fovOf(35) }), { direction: 'right', height: 'high', lens: 35 })
  assert.deepEqual(matchPresets({ azimuth: -40, elevation: 12.6, fov: 33 }), { direction: null, height: null, lens: null })
  assert.deepEqual(['left', 'rear', 'front-left'].map((id) => viewFor({ azimuth: DIRECTIONS.find((item) => item.id === id).azimuth, elevation: 4 })), ['side', 'rear', 'angle'])
  assert.equal(viewFor(ABOVE), 'hood')
})

test('the view cube shows the faces turned to the camera, front on the left of the left side', () => {
  const names = (azimuth, elevation) => cubeView({ azimuth, elevation }).map(({ id }) => id).sort()
  assert.deepEqual(names(0, 0), ['left'])
  assert.deepEqual(names(-45, 20), ['above', 'front', 'left'])
  assert.deepEqual(names(135, 20), ['above', 'rear', 'right'])
  assert.deepEqual(names(0, 90), ['above'])
  const faces = cubeView({ azimuth: -45, elevation: 20 })
  const middle = (id) => faces.find((face) => face.id === id).matrix[4]
  assert.ok(middle('front') < 0 && middle('left') > 0)
  for (const { outline } of faces) for (const point of outline) assert.ok(Math.hypot(...point) <= 1 + 1e-9)
})

test('each place on the cube looks from the side it is drawn on', () => {
  for (const cell of CUBE_CELLS) {
    // Seen from that very place, the cell is in the middle of the cube.
    const polygons = cubeView(cell).flatMap(({ cells }) => cells.filter(({ id }) => id === cell.id).flatMap((item) => item.polygons))
    assert.ok(polygons.length, cell.id)
    const centre = [0, 1].map((i) => polygons.flat().reduce((sum, point) => sum + point[i], 0) / polygons.flat().length)
    assert.ok(Math.hypot(...centre) < 0.3, `${cell.id} is at ${centre}`)
    assert.equal(nearestCell(cell).id, cell.id)
  }
  const seen = new Set(DIRECTIONS.flatMap(({ azimuth }) => cubeView({ azimuth, elevation: 40 }).flatMap(({ cells }) => cells.map(({ id }) => id))))
  assert.equal(seen.size, CUBE_CELLS.length)
})

test('arrow keys go round the cube and up to the view from above', () => {
  let id = 'front-left-eye'
  const round = DIRECTIONS.map(() => (id = cellBeside(id, 'ArrowRight').id))
  assert.equal(new Set(round).size, 8)
  assert.equal(id, 'front-left-eye')
  assert.equal(cellBeside(id, 'ArrowLeft').id, 'front-eye')
  assert.equal(cellBeside(id, 'ArrowUp').id, 'front-left-high')
  assert.equal(cellBeside('front-left-high', 'ArrowUp').id, 'above')
  assert.equal(cellBeside('above', 'ArrowDown', 0).id, 'left-high')
  assert.equal(cellBeside('left-high', 'ArrowDown').id, 'left-eye')
  assert.equal(cellBeside('left-eye', 'Tab'), null)
})
