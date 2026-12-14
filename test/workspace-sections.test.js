import test from 'node:test'
import assert from 'node:assert/strict'
import { sectionEnabled, sectionProblems, workspaceSections } from '../src/engine/workspace-sections.js'

test('a logo alone does not turn on empty authoring tools', () => {
  const brand = { families: [{ id: 'main' }], vehicles: { liveries: [] }, devices: { mockups: [] } }
  for (const id of Object.keys(workspaceSections)) assert.equal(sectionEnabled(brand, id), false)
  assert.equal(sectionEnabled(brand, 'vehicles', { draft: true }), true)
  assert.equal(sectionEnabled(brand, 'vehicles', { draft: true, shared: true }), false)
  brand.workspaceSections = { products: true, vehicles: false }
  assert.equal(sectionEnabled(brand, 'vehicles', { draft: true }), false)
  assert.equal(sectionEnabled(brand, 'products'), true)
  assert.equal(sectionEnabled(brand, 'products', { shared: true }), false)
  assert.deepEqual(sectionProblems(brand), [])
  assert.equal(sectionProblems({ workspaceSections: { vehicles: 1, cloth: true } }).length, 2)
})

test('visibility follows the current brand and explicit settings preserve the content', () => {
  const brand = { guide: { pages: [{}] }, devices: { frames: [{}] }, apparel: { designs: [{}] }, vehicles: { liveries: [{}] }, products: { items: [{}] }, web: { intro: 'Example' }, documents: [{}] }
  for (const id of Object.keys(workspaceSections)) {
    assert.equal(sectionEnabled(brand, id), true)
    assert.equal(sectionEnabled({ ...brand, workspaceSections: { [id]: false } }, id), false)
    assert.equal(sectionEnabled(brand, id), true)
  }
})

test('Province packs expose the fleet by default and respect an explicit opt-out', () => {
  const brand = { id: 'bc-province-1977' }
  assert.equal(sectionEnabled(brand, 'vehicles'), true)
  assert.equal(sectionEnabled({ ...brand, workspaceSections: { vehicles: false } }, 'vehicles'), false)
  assert.equal(sectionEnabled({ id: 'bc-hydro-1983' }, 'vehicles'), false)
})
