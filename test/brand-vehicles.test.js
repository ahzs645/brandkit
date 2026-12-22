// A brand's own vehicles: checked, turned into areas and models, saved with the brand, and kept
// apart from another brand's. And the arithmetic of turning a tractor against its trailer.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { BASE_SIZES, openVehiclesOf, vehicleEntries, vehicleModelFiles, vehicleModelProblems, withBrandVehicle, withoutBrandVehicle } from '../src/mockups/brand-vehicles.js'
import { brandVehicle, shapeOf } from '../src/mockups/vehicle-registry.js'
import { SCHEMA, VEHICLES, areasFor, defaultWrap, validateProject } from '../src/mockups/vehicle-layout.js'
import { defaultConfiguration, isArticulated } from '../src/mockups/vehicle-configuration.js'
import { VEHICLE_MODELS, lengthOf, vehicleModel } from '../src/mockups/vehicle-models.js'
import { liveryProblems } from '../src/mockups/vehicle-livery.js'
import { guessMaterials, readGlb } from '../src/mockups/glb-file.js'
import { HITCH_LIMIT, RIG_VIEWS, matchRigView, otherSide, partTurns, pivotX, poseRig, rigCorners, turnPart, wrapAngle } from '../src/mockups/rig-pose.js'
import { liveryProject } from '../src/mockups/vehicle-livery.js'
import { planKit } from '../src/engine/kit.js'
import { sectionEnabled } from '../src/engine/workspace-sections.js'
import { validateBrand } from '../src/engine/brand.js'

const northwind = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url)))
const van = { id: 'depot-van', label: 'Depot van', base: 'sprinter-144', length: 6.4, height: 2.7, colour: 'white' }
const tram = {
  id: 'tram', label: 'Tram', file: 'vehicles/tram.glb', length: 18, front: '+z', materials: { paint: ['Body'], glass: ['Window'] },
  areas: { left: { label: 'Long side', x: -2, y: 1.2, width: 6, height: 0.9 } }, licence: 'CC BY 4.0', creator: 'A maker', source: 'https://example.com/tram'
}
const brandWith = (...models) => ({ ...northwind, vehicles: { ...northwind.vehicles, models } })
const project = (model, area = 'left') => ({ schema: SCHEMA, model, paint: '#ffffff', wrap: defaultWrap(), backdrop: 'studio', layers: [{ id: 'one', name: 'One', model, area, visible: true, locked: false, placement: { u: 0, v: 0, width: 0.5, rotation: 0 }, artwork: { kind: 'logo', logo: 'x', tagline: '', website: '', upload: null, file: '' } }] })
test.afterEach(() => openVehiclesOf(null))

test('every library shape a brand can build on has its real size recorded', async () => {
  const shapes = Object.entries(VEHICLE_MODELS).filter(([, model]) => !model.legacy).map(([id]) => id)
  assert.deepEqual(Object.keys(BASE_SIZES).sort(), shapes.sort())
  for (const [id, [length]] of Object.entries(BASE_SIZES)) assert.equal(length, VEHICLES[id].length, id)
})

test('a vehicle on a library shape takes its areas, stretched to its own size', () => {
  const brand = brandWith(van)
  assert.deepEqual(vehicleModelProblems(brand), [])
  openVehiclesOf(brand)
  const [length, , height] = BASE_SIZES['sprinter-144']
  const base = VEHICLES['sprinter-144'].areas['left-body']
  const own = areasFor('depot-van')['left-body']
  assert.ok(Math.abs(lengthOf('depot-van') - 6.4) < 1e-9)
  assert.ok(Math.abs(own.width / base.width - 6.4 / length) < 1e-9)
  assert.ok(Math.abs(own.height / base.height - 2.7 / height) < 1e-9)
  assert.ok(Math.abs(own.origin[1] / base.origin[1] - 2.7 / height) < 1e-9)
  const model = vehicleModel('depot-van')
  assert.equal(model.url, VEHICLE_MODELS['sprinter-144'].url)
  assert.equal(model.label, 'Depot van')
  assert.equal(model.own, true)
  assert.equal(validateProject(project('depot-van', 'left-body')).model, 'depot-van')
})

test('its panels can be moved, added or taken away', () => {
  openVehiclesOf(brandWith({ ...van, areas: { rear: false, roof: { x: 1, y: 0, width: 2, height: 1.2 }, left: { label: 'Cab', x: -1, y: 1, width: 0.8, height: 0.3 } } }))
  const areas = areasFor('depot-van')
  assert.equal(areas.rear, undefined)
  assert.deepEqual(areas.roof.normal, [0, 1, 0])
  assert.equal(areas.left.label, 'Cab')
  assert.equal(areas.left.width, 0.8)
  // Artwork on a panel that has gone is moved, not lost with the mockup.
  assert.equal(validateProject(project('depot-van', 'rear')).layers[0].area, Object.keys(areas)[0])
})

test('a vehicle follows its base shape’s own behaviour', () => {
  openVehiclesOf(brandWith({ id: 'linehaul', label: 'Linehaul', base: 'semi', length: 16 }, { id: 'ute', label: 'Ute', base: 'pickup' }))
  assert.equal(shapeOf('linehaul'), 'semi')
  assert.ok(isArticulated('linehaul'))
  assert.deepEqual(defaultConfiguration('linehaul'), defaultConfiguration('semi'))
  assert.equal(defaultConfiguration('ute').cover, 'open')
})

test('one brand’s vehicles are never another’s', () => {
  openVehiclesOf(brandWith(van))
  assert.ok(brandVehicle('depot-van'))
  assert.throws(() => validateProject(project('tram')), /Invalid model/)
  // Checking another brand does not change which one is open.
  assert.deepEqual(liveryProblems(brandWith(tram)), [])
  assert.ok(brandVehicle('depot-van'))
  assert.equal(brandVehicle('tram'), null)
  openVehiclesOf(northwind)
  assert.equal(brandVehicle('depot-van'), null)
  assert.throws(() => validateProject(project('depot-van')), /Invalid model/)
})

test('a brand’s 3D file is described well enough to draw', () => {
  const brand = brandWith(tram)
  assert.deepEqual(vehicleModelProblems(brand), [])
  openVehiclesOf(brand)
  const model = vehicleModel('tram')
  assert.equal(model.file, 'vehicles/tram.glb')
  assert.equal(model.rotation, -Math.PI / 2)
  assert.equal(model.creditRequired, true)
  assert.equal(areasFor('tram').left.label, 'Long side')
  assert.deepEqual(vehicleModelFiles(brand), ['vehicles/tram.glb'])
  assert.ok(planKit(brand, { assets: true }).some((entry) => entry.path === 'vehicles/tram.glb'))
})

test('what is wrong with a vehicle is said plainly', () => {
  const problem = (spec) => vehicleModelProblems(brandWith(spec)).join(' ')
  assert.match(problem({ ...van, id: 'pickup' }), /`id` of a vehicle brandkit ships/)
  assert.match(problem({ ...van, base: 'spaceship' }), /`base` brandkit does not have/)
  assert.match(problem({ ...van, base: 'truck-canopy' }), /`base` brandkit does not have/)
  assert.match(problem({ ...van, file: 'x.glb' }), /either a `base` shape or a 3D `file`/)
  assert.match(problem({ ...van, height: 9 }), /stretched too far/)
  assert.match(problem({ id: 'rig', label: 'Rig', base: 'semi', width: 2.6 }), /only set the `length`/)
  assert.match(problem({ ...van, colour: 'nope' }), /not a colour of the brand/)
  assert.match(problem({ ...tram, licence: '' }), /needs a `licence`/)
  assert.match(problem({ ...tram, file: '../tram.glb' }), /\.glb inside the brand/)
  assert.match(problem({ ...tram, file: 'https://example.com/tram.glb' }), /\.glb inside the brand/)
  assert.match(problem({ ...tram, areas: { bonnet: { x: 0, y: 1, width: 1, height: 1 } } }), /area `bonnet`/)
  assert.match(problem({ ...tram, source: 'javascript:alert(1)' }), /not a web address/)
  assert.match(vehicleModelProblems(brandWith(van, van)).join(' '), /same `id`/)
  assert.match(validateBrand(brandWith({ ...van, base: 'spaceship' })).join(' '), /Vehicle `depot-van`/)
})

test('a design can use the brand’s own vehicle, which then cannot be removed', () => {
  const livery = { id: 'depot', label: 'Depot design', model: 'depot-van', lettering: { logo: 'northwind/horizontal/ink' }, placements: { left: { u: 0, v: 0, width: 0.6, rotation: 0 } } }
  const brand = { ...northwind, vehicles: { models: [van], liveries: [livery] } }
  assert.deepEqual(liveryProblems(brand), [])
  assert.match(liveryProblems({ ...northwind, vehicles: { liveries: [livery] } }).join(' '), /neither brandkit’s nor the brand’s own/)
  assert.throws(() => withoutBrandVehicle(brand, 'depot-van'), /Depot design/)
})

test('a design on a vehicle without a left panel opens on one it has', () => {
  const box = { ...tram, id: 'box', areas: { rear: { label: 'Doors', x: 0, y: 1.2, width: 1.6, height: 1.4 } } }
  const brand = brandWith(box)
  openVehiclesOf(brand)
  const { area, placements } = liveryProject(brand, { id: 'x', label: 'X', model: 'box' })
  assert.equal(area, 'rear')
  assert.deepEqual(Object.keys(placements), ['rear'])
})

test('vehicles are added, changed and removed with their files', () => {
  let brand = withBrandVehicle(northwind, { label: 'Depot van', base: 'sprinter-144' })
  brand = withBrandVehicle(brand, { label: 'Depot van', base: 'g16-van' })
  assert.deepEqual(brand.vehicles.models.map((item) => item.id), ['depot-van', 'depot-van-2'])
  assert.equal(brand.vehicles.liveries, northwind.vehicles.liveries)
  brand = withBrandVehicle(brand, { ...tram, id: undefined }, { 'vehicles/tram.glb': 'AAAA' })
  assert.equal(brand.assets['vehicles/tram.glb'], 'AAAA')
  brand = withBrandVehicle(brand, { ...tram, file: 'vehicles/tram-2.glb' }, { 'vehicles/tram-2.glb': 'BBBB' })
  assert.deepEqual(Object.keys(brand.assets), ['vehicles/tram-2.glb'])
  brand = withoutBrandVehicle(brand, 'tram')
  assert.equal(brand.assets, undefined)
  assert.equal(withoutBrandVehicle(withoutBrandVehicle(brand, 'depot-van'), 'depot-van-2').vehicles.models, undefined)
  assert.throws(() => withBrandVehicle(northwind, { label: ' ', base: 'pickup' }), /Name this vehicle/)
  assert.equal(sectionEnabled({ vehicles: { models: [van] } }, 'vehicles'), true)
})

const glb = (json) => {
  const text = new TextEncoder().encode(JSON.stringify(json).padEnd(Math.ceil(JSON.stringify(json).length / 4) * 4))
  const out = new Uint8Array(20 + text.length)
  const view = new DataView(out.buffer)
  ;[0x46546c67, 2, out.length, text.length, 0x4e4f534a].forEach((value, i) => view.setUint32(i * 4, value, true))
  out.set(text, 20)
  return out
}
const meshes = [{ primitives: [{ material: 0 }, { material: 1 }] }]
const materials = [{ name: 'Body_paint' }, { name: 'Side window' }, { name: 'Not used' }]

test('a 3D file is read before it is trusted', () => {
  const read = readGlb(glb({ meshes, materials }))
  assert.deepEqual(read.materials.map((item) => item.name), ['Body_paint', 'Side window'])
  assert.deepEqual(guessMaterials(read.materials), { paint: ['Body_paint'], glass: ['Side window'] })
  assert.throws(() => readGlb(new Uint8Array(40)), /binary glTF/)
  assert.throws(() => readGlb(glb({ meshes, materials, buffers: [{ uri: 'https://example.com/a.bin' }] })), /refers to other files/)
  assert.throws(() => readGlb(glb({ meshes, materials, images: [{ uri: '../logo.png' }] })), /refers to other files/)
  assert.throws(() => readGlb(glb({ meshes, materials, extensionsRequired: ['KHR_draco_mesh_compression'] })), /Draco compression/)
  assert.throws(() => readGlb(glb({ meshes, materials: [{}, {}] })), /no named materials/)
  assert.throws(() => readGlb(glb({ materials })), /no shapes/)
  for (const [id, model] of Object.entries(VEHICLE_MODELS)) if (!model.legacy) assert.ok(readGlb(readFileSync(new URL(model.url))).materials.length, id)
})

// --- Tractor and trailer ----------------------------------------------------------------------
const close = (a, b, message) => assert.ok(Math.abs(a - b) < 1e-6, `${message ?? ''} ${a} ≠ ${b}`)
/** Where a point fixed to the trailer appears to the camera, as the studio draws it. */
const seen = (camera, [x, y, z]) => {
  const pivot = new THREE.Vector3(pivotX(), 0, 0)
  const point = new THREE.Vector3(x, y, z).sub(pivot).applyAxisAngle(new THREE.Vector3(0, 1, 0), -THREE.MathUtils.degToRad(camera.hitch ?? 0)).add(pivot)
  const eye = new THREE.PerspectiveCamera(33, 1.5, 0.05, 200)
  const target = new THREE.Vector3(camera.x, camera.y, camera.z)
  eye.position.setFromSphericalCoords(camera.distance, THREE.MathUtils.degToRad(90 - camera.elevation), THREE.MathUtils.degToRad(camera.azimuth)).add(target)
  eye.lookAt(target)
  eye.updateMatrixWorld(true)
  return point.project(eye)
}

test('turning the front leaves the trailer where it is on screen', () => {
  const camera = { azimuth: -40, elevation: 12, distance: 24, hitch: 10, x: 0.4, y: 1.8, z: -0.3 }
  const next = { ...camera, ...turnPart(camera, 'front', -75) }
  close(partTurns(next).front, -75)
  close(partTurns(next).trailer, partTurns(camera).trailer)
  for (const point of [[6, 1, 1.2], [-2, 4, -1.2]]) {
    const [a, b] = [seen(camera, point), seen(next, point)]
    close(a.x, b.x)
    close(a.y, b.y)
  }
})

test('turning the trailer leaves the camera, and so the front, alone', () => {
  const camera = { azimuth: 170, elevation: 5, distance: 24, hitch: 0, x: 0, y: 2, z: 0 }
  assert.deepEqual(turnPart(camera, 'trailer', -150), { hitch: 40 })
  close(partTurns({ ...camera, hitch: 40 }).trailer, -150)
})

test('the coupling folds only so far', () => {
  const camera = { azimuth: 0, hitch: 0, x: 0, z: 0 }
  assert.equal(turnPart(camera, 'trailer', 120).hitch, HITCH_LIMIT)
  assert.equal(turnPart({ ...camera, azimuth: -15, hitch: 65 }, 'trailer', 180).hitch, HITCH_LIMIT)
  const front = turnPart(camera, 'front', 120)
  assert.equal(front.hitch, -HITCH_LIMIT)
  close(front.azimuth, HITCH_LIMIT)
  assert.equal(poseRig({ front: 0, trailer: 170 }).hitch, HITCH_LIMIT)
})

test('arrangements are distinct, reachable and mirror to the other side', () => {
  for (const view of RIG_VIEWS) {
    assert.ok(Math.abs(wrapAngle(view.front - view.trailer)) <= HITCH_LIMIT)
    assert.deepEqual(matchRigView(poseRig(view)), { id: view.id, side: 'left' })
    assert.deepEqual(matchRigView(poseRig(otherSide(view))), { id: view.id, side: 'right' })
    const back = otherSide(otherSide(view))
    close(back.front, view.front)
  }
  assert.equal(matchRigView({ azimuth: 17, hitch: 3 }), null)
})

test('a folded rig is framed by its own corners', () => {
  const size = { length: 15.18, width: 2.84, height: 4.45 }
  const straight = rigCorners(size, 0)
  close(Math.max(...straight.map(([x]) => x)), 7.59)
  close(Math.min(...straight.map(([x]) => x)), -7.59)
  const folded = rigCorners(size, 60)
  assert.ok(Math.max(...folded.map(([, , z]) => Math.abs(z))) > 8)
})
