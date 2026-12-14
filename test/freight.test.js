import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3, Vector3, Raycaster } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { FREIGHT, freightSpec } from '../src/mockups/freight.js'
import { freightProject } from '../src/mockups/freight-project.js'
import { VEHICLE_MODELS } from '../src/mockups/vehicle-models.js'
import { areasFor, validateProject, copyProject } from '../src/mockups/vehicle-layout.js'
import { vehicleLogos } from '../src/mockups/vehicle-artwork.js'
import { freightDrawing } from '../src/mockups/freight-drawing.js'

const logos = vehicleLogos(JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url))))
for (const id of Object.keys(FREIGHT)) {
  test(id + ' registered geometry has matching profiles and exposed placement surfaces', async () => {
    const spec = freightSpec(id)
    const bytes = readFileSync(new URL(VEHICLE_MODELS[id].url))
    const { scene } = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length), '')
    const bounds = new Box3().setFromObject(scene)
    const mm = bounds.getSize(new Vector3()).multiplyScalar(1000)
    assert.deepEqual(mm.toArray().map(Math.round), [spec.length, spec.height, spec.breadth])
    scene.position.x = -mm.x / 2000
    scene.updateMatrixWorld(true)
    for (const [key, area] of Object.entries(areasFor(id))) {
      for (const u of [-0.47, 0, 0.47])
        for (const v of [-0.47, 0, 0.47]) {
          const n = new Vector3(...area.normal)
          const p = new Vector3(...area.origin)
            .addScaledVector(n, 20)
            .addScaledVector(new Vector3(...area.uAxis), u * area.width)
            .addScaledVector(new Vector3(...area.vAxis), v * area.height)
          const hits = new Raycaster(p, n.negate()).intersectObject(scene, true)
          const paint = hits.find((hit) => hit.object.material.name === 'paint')
          const where = [id, key, u, v].join(' ')
          assert.ok(paint, where)
          assert.ok(paint.distance - hits[0].distance < 0.04, where + ' obscured by ' + hits[0].object.name)
          if (key.endsWith('body') || key === 'rear' || key === 'front' || id === 'trailer')
            assert.equal(paint.object.userData.paintRole, 'cargo')
        }
    }
    const project = validateProject(freightProject(id, logos))
    assert.deepEqual(validateProject(copyProject(project)).layers, project.layers)
    for (const name of ['left', 'right', 'front', 'rear', 'top']) {
      const drawing = freightDrawing({ project, name, width: 1820, height: 920, density: 250 })
      assert.doesNotMatch(drawing.body + drawing.mask + drawing.detail, /NaN|Infinity|undefined|<image /)
      if (['left', 'right'].includes(name)) {
        assert.equal(drawing.body.match(/<circle /g).length, spec.axles.length * 2)
        if (spec.cab) assert.match(drawing.body, /Q/)
      }
    }
  })
}
test('cargo paint cannot be supplied as markup and does not affect the cab', () => {
  const p = freightProject('semi', logos)
  p.configuration = { cargoPaint: '#babbbc' }
  const saved = validateProject(p)
  assert.notEqual(saved.paint, saved.configuration.cargoPaint)
  p.configuration.cargoPaint = 'red" onload="'
  assert.throws(() => validateProject(p), /cargo colour/)
})
