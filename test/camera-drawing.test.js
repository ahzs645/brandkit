import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { cameraDrawing } from '../src/mockups/camera-drawing.js'
import { uvProjection, warpPath } from '../src/mockups/camera-artwork.js'

const setup = () => {
  const camera = new T.PerspectiveCamera(60, 2, 0.1, 50)
  camera.position.z = 5
  const root = new T.Group()
  root.add(new T.Mesh(new T.BoxGeometry(2, 1, 1), new T.MeshBasicMaterial({ name: 'paint', color: '#de2411' })))
  const options = {
    camera,
    root,
    brand: 'A & B',
    info: { label: 'Box <test>', paint: 'paint' },
    size: { width: 600, height: 300 }
  }
  const draw = (override = {}) => cameraDrawing({ ...options, ...override }).svg
  return { camera, root, draw }
}

test('camera drawing respects pan, orbit, viewport, zoom and paint without reframing', () => {
  const { camera, draw } = setup()
  const initial = draw()
  assert.match(initial, /A &amp; B · Box &lt;test&gt;/)
  assert.match(initial, /viewBox="0 0 600 300"/)
  assert.match(initial, /id="vehicle-paint-left" fill="#de2411"/)
  assert.doesNotMatch(initial, /vehicle-paint-(right|roof|rear|front)|<image|<rect/)
  camera.position.set(-3, 2, -5)
  camera.lookAt(0.5, 0, 0)
  camera.updateMatrixWorld()
  const before = camera.matrixWorld.clone()
  const tilted = draw()
  assert.match(tilted, /vehicle-paint-right/)
  assert.match(tilted, /vehicle-paint-roof/)
  assert.match(tilted, /vehicle-paint-front/)
  assert.doesNotMatch(tilted, /vehicle-paint-left/)
  assert.ok(camera.matrixWorld.equals(before))
  camera.zoom = 1.5
  camera.updateProjectionMatrix()
  assert.notEqual(draw(), tilted)
  camera.position.x += 100
  assert.throws(() => draw(), /outside the frame/)
})

test('a layer occluded by a solid panel has no artwork or clipping group', () => {
  const { draw, root } = setup()
  const decal = new T.Mesh(
    new T.PlaneGeometry(1, 0.8),
    new T.MeshBasicMaterial({ map: new T.Texture(), transparent: true, depthWrite: false })
  )
  decal.position.z = -0.6
  const original = draw()
  assert.equal(draw({ artwork: [{ id: 'invisible', meshes: [decal] }] }), original)
  root.children[0].visible = false
  assert.throws(() => draw(), /outside the frame/)
})

test('perspective interpolation uses homogeneous depth before dividing by W', () => {
  // The far edge is twice as far from the camera as the near edge.
  const project = uvProjection(
    [
      [
        [-1, 1, 0, 1, 0, 0],
        [1, 1, 1, 2, 1, 0],
        [-1, -1, 0, 1, 0, 1]
      ]
    ],
    600,
    300
  )
  assert.deepEqual(project(0, 0), [0, 0])
  assert.deepEqual(project(1, 0), [450, 75])
  assert.deepEqual(project(0.5, 0.5), [300, 150])
  assert.ok(Math.abs(project(0.5, 0)[1] - 50) < 1e-6)
  assert.equal(warpPath('M0 0 H10 L0 10 Z', 'scale(.1)', project), 'M0,0L450,75L0,300L0,0Z')
  assert.equal(uvProjection([], 600, 300), null)
})

test('warped source curves and the closing edge follow curved body panels', () => {
  const warp = (x, y) => [x, y + 0.03 * x * x]
  const result = warpPath('M0 0 c10 -20 20 -20 30 0 v15 z', 'translate(2 3)', warp)
  assert.match(result, /^M2,3.12Q/)
  assert.match(result, /Q[^Q]+2,3.12Z$/)
  assert.doesNotMatch(result, /NaN|Infinity/)
  assert.match(warpPath('M0 0a3 3 0 0 1 6 0', '', warp), /Q/)
})

test('a manual export has a single editable border across the painted panels and roof trim', () => {
  const { root, camera, draw } = setup()
  const trim = new T.Mesh(new T.BoxGeometry(2, 0.1, 1), new T.MeshBasicMaterial({ name: 'seam' }))
  trim.position.y = 0.53
  root.add(trim)
  const info = { label: 'Study', paint: 'paint', fidelity: 'reference' }
  const svg = draw({ info })
  assert.match(svg, /id="vehicle-seams"/)
  const path = svg.match(/id="vehicle-outline" fill="none" stroke="#191c20"[^>]+ d="([^"]+)"/)[1]
  assert.equal(path.match(/M/g).length, 1)
  assert.doesNotMatch(draw(), /vehicle-outline/)
  camera.position.set(-3, 2, -5)
  camera.lookAt(0, 0, 0)
  assert.ok(!draw({ info }).includes(path))
})
