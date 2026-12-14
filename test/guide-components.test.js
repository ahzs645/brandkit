import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { validateBrand } from '../src/engine/brand.js'
import { guidePages } from '../src/engine/guide.js'
import { componentKey, guideTargets, pageConnections, withGuideLinks } from '../src/app/guide-components.js'
import { manualVehicles } from '../src/app/manual-vehicles.js'
import { freightProject } from '../src/mockups/freight-project.js'
import { vehicleLogos } from '../src/mockups/vehicle-artwork.js'
import { liveryProject, withVehicleGuide } from '../src/mockups/vehicle-livery.js'
import { vehicleCamera } from '../src/mockups/vehicle-layout.js'

const brand = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url)))
const entries = ['guide', 'patterns', 'templates', 'vehicles', 'clothing', 'products', 'logos', 'colour'].map((id) => ({
  id,
  label: id
}))
test('Application drawings are linked by element source, including multiple components on one page', () => {
  const app = guidePages({ brand }).find((p) => p.name === 'Applications')
  const connected = pageConnections(brand, 'guide', app, guideTargets(brand, entries))
  assert.equal(connected.spots.length, 6)
  assert.equal(connected.spots[0].target.id, 'business-card-front')
  assert.ok(connected.spots.every((s) => s.width > 0 && s.height > 0 && s.target.view === 'templates'))
  assert.deepEqual(pageConnections(brand, 'guide', app, guideTargets(brand, [])).links, [])
})
test('Only available targets are linked. Mockup IDs are scoped by studio and products by ID', () => {
  const product = { id: 'inverter', name: 'Inverter' }
  const examples = ['vehicles', 'clothing'].map((view) => ({ view, id: 'field', label: 'Field' }))
  const b = { ...brand, products: { items: [product] } }
  const targets = guideTargets(b, entries, examples)
  const key = 'guide/example'
  const ids = ['products/item/inverter', 'vehicles/item/field', 'clothing/item/field']
  const linked = withGuideLinks(b, key, [...ids, ...ids, 'unknown/item'])
  const page = { id: 'example' }
  assert.deepEqual(pageConnections(linked, 'guide', page, targets).links.map(componentKey), ids)
  const limited = guideTargets(
    b,
    entries.filter((e) => e.id === 'products'),
    examples
  )
  assert.deepEqual(
    pageConnections(linked, 'guide', page, limited).links.map((x) => x.label),
    ['Inverter']
  )
  assert.equal(pageConnections(linked, 'sheets', page, targets).links.length, 0)
  assert.equal(withGuideLinks(linked, key, []).guide.componentLinks[key], undefined)
  assert.equal(brand.guide.componentLinks, undefined)
})
test('Manual drawings launch the relevant study or vehicle model', () => {
  const resolve = manualVehicles(brand)
  const get = (id) => resolve({ id, width: 774, height: 603 }).links.map((t) => t.study ?? t.design.model)
  assert.deepEqual(get('G16'), ['g16-van','semi'])
  assert.deepEqual(get('G17'), ['g17-pickup','g17-sedan','g17-box'])
  assert.deepEqual(get('V14'), ['semi','tractor'])
  assert.deepEqual(get('G15'), [])
  assert.deepEqual(get('H44'), ['sprinter-144'])
  assert.deepEqual(get('H45'), ['box-truck'])
  assert.deepEqual(get('H46'), ['semi'])
})
test('Saving a guide retains the full layered design and viewpoint. Updating preserves its link', () => {
  const logos = vehicleLogos(brand)
  const project = freightProject('semi', logos)
  project.camera = { projection: 'perspective', view: 'angle', distance: 30, x: -0.1, y: 1, z: 0.2, elevation: 0, azimuth: 31.25 }
  project.configuration = { cargoPaint: '#abc123' }
  project.backdrop = '#121212'
  project.layers[2].locked = true
  const next = withVehicleGuide(brand, { name: 'Field service', description: 'Semi', project })
  const item = next.vehicles.liveries.at(-1)
  assert.equal(item.id, 'field-service-2')
  assert.deepEqual(validateBrand(next), [])
  const copy = liveryProject(next, item, { logos: logos.map((x) => x.id) })
  assert.equal(copy.layers.length, 12)
  assert.equal(copy.layers[2].locked, true)
  assert.deepEqual(copy.configuration, project.configuration)
  assert.deepEqual(copy.camera, project.camera)
  assert.equal(copy.backdrop, '#121212')
  const updated = withVehicleGuide(next, { id: item.id, name: 'Updated', description: '', project: copy })
  assert.equal(updated.vehicles.liveries.at(-1).id, item.id)
  assert.equal(updated.vehicles.liveries.length, next.vehicles.liveries.length)
  assert.throws(() => withVehicleGuide(next, { id: 'field-service', name: 'Test', project: copy }), /existing/)
  assert.throws(() => vehicleCamera({ ...project.camera, distance: 0 }), /camera/)
  assert.throws(() => vehicleCamera({ ...project.camera, elevation: NaN }), /camera/)
  assert.deepEqual(vehicleCamera({ projection: 'orthographic', view: 'front' }), { projection: 'orthographic', view: 'front' })
})
