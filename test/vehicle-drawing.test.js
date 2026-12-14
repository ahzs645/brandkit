import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { Box3, Vector3, Raycaster } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { VEHICLE_MODELS, lengthOf } from '../src/mockups/vehicle-models.js'
import { areasFor } from '../src/mockups/vehicle-layout.js'
import { materialContours } from '../src/mockups/vehicle-drawing.js'

test('material contours preserve separate panels and holes in the paint', () => {
  const width = 28, height = 18
  const data = new Uint8ClampedArray(width * height * 4)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    data[(width * y + x) * 4] = x > 16 && x < 20 ? 0 : x > 6 && x < 13 && y > 3 && y < 14 ? 2 : 1
  }
  const paths = materialContours({ data, width, height })
  assert.equal(paths.get(1).match(/Z/g).length, 3)
  assert.equal(paths.get(2).match(/Z/g).length, 1)
  assert.doesNotMatch(paths.get(1), /NaN|undefined|Infinity/)
})

for (const [id, width, height] of [['model-3', 2.089, 1.44], ['sprinter-144', 2.3368, 2.72]]) {
  test(id + ' study has the documented dimensions and paint at every artwork centre', async () => {
    const spec = VEHICLE_MODELS[id]
    const bytes = readFileSync(new URL(spec.url))
    assert.equal(createHash('sha256').update(bytes).digest('hex'), spec.sha256)
    const { scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
    const bounds = new Box3().setFromObject(scene)
    const dimensions = bounds.getSize(new Vector3())
    const centre = bounds.getCenter(new Vector3())
    scene.position.set(-centre.x, -bounds.min.y, -centre.z)
    scene.updateMatrixWorld(true)
    assert.ok(Math.abs(dimensions.x - lengthOf(id)) < .002)
    assert.ok(Math.abs(dimensions.y - height) < .002)
    assert.ok(Math.abs(dimensions.z - width) < .002)
    const mesh = []
    scene.traverseVisible((m) => { if (m.material?.name === spec.paint) mesh.push(m) })
    for (const area of Object.values(areasFor(id))) {
      const direction = new Vector3(...area.normal)
      const origin = new Vector3(...area.origin).addScaledVector(direction, 10)
      const hits = new Raycaster(origin, direction.negate()).intersectObjects(mesh)
      assert.ok(hits.length, area.label)
    }
  })
}
