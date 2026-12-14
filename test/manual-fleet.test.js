import { C10 } from '../src/mockups/c10.js'
import { freightProject } from '../src/mockups/freight-project.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Box3, Vector3, Raycaster } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { VEHICLE_REFERENCES } from '../src/mockups/vehicle-references.js'
import { PERIOD_BODIES, MANUAL_VIEWS, PREVIOUS_MESHES } from '../src/mockups/manual-fleet.js'
import { manualProject } from '../src/mockups/manual-project.js'
import { VEHICLE_MODELS } from '../src/mockups/vehicle-models.js'
import { areasFor, validateProject, copyProject } from '../src/mockups/vehicle-layout.js'
import { vehicleLogos } from '../src/mockups/vehicle-artwork.js'
import { vehicleCamera } from '../src/mockups/vehicle-layout.js'

const logos = vehicleLogos(JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url))))
for (const id of Object.keys(PERIOD_BODIES)) {
  test(id + ' registered geometry has matching profiles and exposed placement surfaces', async () => {
    const spec = PERIOD_BODIES[id]
    const bytes = readFileSync(new URL(VEHICLE_MODELS[id].url))
    const { scene } = await new GLTFLoader().parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      ''
    )
    const bounds = new Box3().setFromObject(scene)
    const mm = bounds.getSize(new Vector3()).multiplyScalar(1000)
    assert.equal(Math.round(mm.x), Math.round(spec.length * 1000))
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
          if (id === 'g17-box' && (key.endsWith('body') || key === 'rear'))
            assert.equal(paint.object.userData.paintRole, 'cargo')
        }
    }
  })
}
for (const [id, views] of Object.entries(MANUAL_VIEWS)) {
  test(id + ' has an editable, restorable project for every manual illustration', () => {
    for (const view of views) {
      const p = validateProject(manualProject(id, logos, view.id))
      assert.equal(p.manualView, view.id)
      assert.deepEqual(p.camera, view.camera)
      assert.deepEqual(validateProject(copyProject(p)).layers, p.layers)
      assert.ok(p.layers.length > 0 && p.layers.every((l) => areasFor(id)[l.area]))
    }
  })
}
test('Camera validation rejects impossible lenses and trailer angles', () => {
  const { camera } = MANUAL_VIEWS.semi[0]
  for (const patch of [{ fov: 0 }, { fov: NaN }, { hitch: 90 }, { hitch: Infinity }])
    assert.throws(() => vehicleCamera({ ...camera, ...patch }))
})

test('Photo views have local source images, credits and restorable cameras', () => {
  const unique = new Set()
  for (const [id, photos] of Object.entries(VEHICLE_REFERENCES)) {
    for (const photo of photos) {
      assert.ok(photo.name && photo.author && photo.note && photo.license)
      assert.equal(new URL(photo.source).hostname, 'commons.wikimedia.org')
      assert.equal(new URL(photo.licenseUrl).hostname, 'creativecommons.org')
      assert.equal(readFileSync(new URL(photo.image)).toString('ascii', 8, 12), 'WEBP')
      const project = manualProject(id, logos)
      const restored = validateProject({ ...project, camera: photo.camera })
      assert.deepEqual(restored.camera, photo.camera)
      assert.deepEqual(restored.layers, validateProject(project).layers)
      unique.add(photo.image)
    }
  }
  assert.equal(unique.size, 11)
  assert.equal(VEHICLE_REFERENCES['g17-pickup'].length, 5)
})

test('Previous 1977 files migrate by model and checksum, retaining version checks', () => {
  for (const [id, versions] of Object.entries(PREVIOUS_MESHES))
    for (const old of versions) {
      const { assetVersion, surfaceVersion, sha256 } = VEHICLE_MODELS[id]
      const assets = { [id]: { assetVersion, surfaceVersion, sha256 } }
      const reference = { assetVersion, surfaceVersion, sha256: old }
      const saved = MANUAL_VIEWS[id] ? manualProject(id, logos) : freightProject(id, logos)
      const p = { ...saved, modelSha256: old, assetReferences: { [id]: reference } }
      assert.notEqual(old, sha256)
      assert.equal(validateProject(p, { assets }).assetReferences[id].sha256, sha256)
      assert.throws(() => validateProject({ ...p, modelSha256: '0'.repeat(64) }, { assets }), /different version/)
      reference.surfaceVersion += '-unknown'
      assert.throws(() => validateProject(p, { assets }), /different version/)
      reference.surfaceVersion = surfaceVersion
      reference.sha256 = '1'.repeat(64)
      assert.throws(() => validateProject(p, { assets }), /different version/)
    }
})

test('G16 rear glazing matches the scanned openings and follows the roof rake', async () => {
  const bytes = readFileSync(new URL(VEHICLE_MODELS['g16-van'].url))
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    ''
  )
  const centres = []
  for (const door of ['Left_rear_door', 'Right_rear_door']) {
    const glass = scene.getObjectByName(door).children.find((mesh) => mesh.material.name === 'glass')
    const bounds = new Box3().setFromObject(glass)
    const size = bounds.getSize(new Vector3())
    assert.ok(Math.abs(size.z - 0.399) < 0.003 && Math.abs(size.y - 0.393) < 0.003)
    assert.ok(size.x > 0.09 && size.x < 0.12)
    centres.push(bounds.getCenter(new Vector3()))
  }
  assert.ok(Math.abs(centres[0].z - centres[1].z - 0.683) < 0.004)
  assert.equal(centres[0].y > centres[1].y, true)
})

test('General Manual vehicles start in charcoal while the Vehicle Manual keeps its colours', () => {
  const marks = {}
  for (const id of ['g16-van', 'semi', 'g17-box', 'g17-pickup', 'g17-sedan']) {
    const [general, vehicle] = MANUAL_VIEWS[id].filter((p, i) => i === 0 || p.page.startsWith('V'))
    assert.equal(manualProject(id, logos, general.id, marks).paint, '#56595b')
    assert.equal(manualProject(id, logos, vehicle.id, marks).paint, '#ce222c')
  }
})

test('the C10 shoulder rolls into the upper rail and the van fenders extend beyond the side panel', async () => {
  const sample = async (id) => {
    const bytes = readFileSync(new URL(VEHICLE_MODELS[id].url))
    const { scene } = await new GLTFLoader().parseAsync(
      bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
      ''
    )
    scene.updateMatrixWorld(true)
    return (x, y, side = 1) => {
      const ray = new Raycaster(new Vector3(x, y, side * 3), new Vector3(0, 0, -side))
      const hit = ray.intersectObject(scene, true).find((h) => h.object.material.name === 'paint')
      assert.ok(hit, id + ' ' + [x, y, side].join(' '))
      return Math.abs(hit.point.z)
    }
  }
  const pickup = await sample('g17-pickup')
  const van = await sample('g16-van')
  for (const s of [-1, 1]) {
    assert.ok(pickup(3.12, 0.966, s) > pickup(3.12, 1.212, s) + 0.046)
    assert.ok(pickup(3.12, 0.966, s) > pickup(3.12, 0.74, s) + 0.046)
    for (const x of [0.59, 4.12]) assert.ok(van(x, 0.789, s) > van(2.44, 0.789, s) + 0.031)
  }
})

test('The C10 step and the return at the top of the tailgate have physical depth', async () => {
  const bytes = readFileSync(new URL(VEHICLE_MODELS['g17-pickup'].url))
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    ''
  )
  scene.updateMatrixWorld(true)
  const surface = (y, z, role) => {
    const hits = new Raycaster(new Vector3(6, y, z), new Vector3(-1, 0, 0)).intersectObject(scene, true)
    return hits.find((h) => h.object.material.name === role).point.x
  }
  const at = (C10.tread + C10.bumperTop) / 2000
  const well = surface(at, 0.2, 'well')
  assert.ok(Math.abs(well - C10.well / 1000) < 0.005)
  assert.ok(surface(at, 0, 'plate') > well)
  assert.ok(surface((C10.tread - 6) / 1000, 0, 'tread') > well + 0.09)
  for (const side of [-1, 1]) {
    assert.ok(surface(at, side * 0.55, 'metal') - well > 0.09)
    const rail = surface((C10.rail - 24) / 1000, side * 0.38, 'paint')
    assert.ok(rail > 5.3)
    assert.ok(surface((C10.waist + 13) / 1000, side * 0.38, 'paint') - rail > 0.054)
    assert.ok(surface(0.9, side * 0.937, 'red') > 5.35)
    const window = new Raycaster(new Vector3(6, 1.48, side * 0.4), new Vector3(-1, 0, 0))
    assert.equal(window.intersectObject(scene, true)[0].object.material.name, 'glass')
  }
})

test('Both pickup doors close at the sill and follow the shoulder up to the roof', async () => {
  const bytes = readFileSync(new URL(VEHICLE_MODELS['g17-pickup'].url))
  const { scene } = await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    ''
  )
  scene.updateMatrixWorld(true)
  const perimeter = scene.getObjectByName('Cab_door_perimeter')
  for (const side of [-1, 1]) {
    // A side ray must meet the visible seam at both jambs, including
    // the abrupt change in section where the shoulder rolls out.
    const onSeam = (x, y) => {
      const ray = new Raycaster(new Vector3(x, y, 3 * side), new Vector3(0, 0, -side))
      const seam = ray.intersectObject(perimeter, true)[0]
      assert.ok(seam && seam.point.z * side > 0.78, 'Missing seam at ' + [side, x, y])
      const face = ray.intersectObject(scene, true).find((h) => h.object.material.name === 'paint')
      assert.ok(!face || seam.distance < face.distance, 'Buried seam at ' + [side, x, y])
    }
    for (const x of [C10.doorFront, C10.doorBack]) {
      for (const y of [515, 813, 925, 961, 1018, 1148, 1223]) onSeam(x / 1000, y / 1000)
    }
    onSeam(2.133, 0.426)
    onSeam(2.133, 1.745)
    onSeam(1.699, 1.496)
    onSeam(2.536, 1.509)
  }
})

test('The BC fleet opens with the C10 and resolves illustrated templates to the matching camera', async () => {
  const { provinceFleet, studyForTemplate } = await import('../src/mockups/province-fleet.js')
  assert.equal(provinceFleet[0].plate, 'V08-pickup-perspective')
  const seen = new Set()
  for (const { model, plate, preview } of provinceFleet) {
    assert.equal(plate, MANUAL_VIEWS[model].find(view => view.page.startsWith('V')).id)
    const project = manualProject(model, logos, plate, {})
    assert.equal(project.paint, model === 'v15-trailer' ? '#e3e7df' : /^v1[67]-/.test(model) ? '#f4df00' : '#ce222c')
    if (model === 'semi') assert.equal(project.configuration.cargoPaint, '#d9dedb')
    if (model === 'g17-box') assert.equal(project.configuration.cargoPaint, '#e3e5df')
    assert.equal(readFileSync(new URL(preview)).toString('ascii', 8, 12), 'WEBP')
    for (const view of MANUAL_VIEWS[model]) {
      const target = studyForTemplate({ elements: [{ type: 'background' }, { type: 'illustration', illustration: view.id }] })
      assert.equal(target.study, model === 'tractor' ? 'semi' : model)
      assert.equal(target.plate, view.id)
      seen.add(target.plate)
    }
  }
  assert.equal(seen.size, 32)
  assert.equal(provinceFleet.length, 12)
  assert.equal(studyForTemplate({ elements: [{ type: 'illustration', illustration: 'G15-field-jacket' }] }), null)
})

test('A vehicle colour override is validated and belongs to just one layer', () => {
  const project = manualProject('g17-pickup', logos, 'G17-pickup')
  project.layers[0].artwork.ink = '#A1B2C3'
  const saved = validateProject(JSON.parse(JSON.stringify(project)))
  assert.equal(saved.artwork.ink, '#a1b2c3')
  assert.equal(saved.layers[1].artwork.ink, undefined)
  saved.layers[0].artwork.ink = 'none'
  assert.throws(() => validateProject(saved), /artwork colour/)
})
