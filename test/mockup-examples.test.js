import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { contrast } from '../src/engine/brand.js'
import { apparelExamples, vehicleExamples, deviceExamples } from '../src/mockups/examples.js'
import { vehicleLogos } from '../src/mockups/vehicle-artwork.js'
import { liveryProject, liveryProblems } from '../src/mockups/vehicle-livery.js'
import { validateProject as vehicle } from '../src/mockups/vehicle-layout.js'
import { apparelDesignProblems, apparelDesignProject } from '../src/mockups/apparel-design.js'
import { apparelLayerStatus, changeGarment, validateApparelProject } from '../src/mockups/apparel-layout.js'
import { apparelReviewSvg } from '../src/mockups/apparel-review-sheet.js'
import { mockupProject, validateProject as device } from '../src/mockups/device-project.js'

const brand = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url)))
const logos = vehicleLogos(brand)
const ids = logos.map(({ id }) => id)
const json = (value) => JSON.parse(JSON.stringify(value))

test('the four briefs have matching, editable examples and thumbnails across all studios', () => {
  const sets = {
    vehicles: [vehicleExamples(brand, logos), brand.vehicles.liveries],
    clothing: [apparelExamples(brand, logos), brand.apparel.designs],
    devices: [deviceExamples(), brand.devices.mockups]
  }
  for (const [kind, [generated, examples]] of Object.entries(sets)) {
    assert.deepEqual(json(generated), examples)
    assert.deepEqual(examples.map(({ id, label }) => [id, label]), brand.devices.mockups.map(({ id, label }) => [id, label]))
    for (const example of examples) {
      const preview = readFileSync(new URL(`../src/mockups/examples/northwind/${kind}-${example.id}.webp`, import.meta.url))
      assert.equal(preview.toString('ascii', 8, 12), 'WEBP')
      if (kind === 'vehicles') {
        const project = vehicle(json(liveryProject(brand, example)), { logos: ids })
        assert.equal(project.model, example.model)
        assert.equal(project.layers.length, Object.keys(example.placements).length)
      } else if (kind === 'clothing') {
        const project = validateApparelProject(json(apparelDesignProject(brand, example, { logos })), { logos: ids })
        assert.equal(project.product, example.product)
        assert.ok(project.layers.every((layer) => apparelLayerStatus(project, layer).placed))
      } else {
        const project = device(json(mockupProject(brand, example)))
        assert.equal(project.preset, example.preset)
        assert.equal(project.slots.length, example.slots.length)
      }
    }
  }
})

test('single-ink brands get contrasting examples without mutating their colours', () => {
  for (const ink of ['#ffffff', '#111111']) {
    const other = { colours: { primary: ink } }
    const entries = [{ id: 'only', ink }]
    const liveries = vehicleExamples(other, entries)
    const designs = apparelExamples(other, entries)
    assert.deepEqual(liveryProblems({ ...other, vehicles: { liveries } }), [])
    assert.deepEqual(apparelDesignProblems({ ...other, apparel: { designs } }), [])
    for (const example of [...liveries, ...designs]) assert.ok(contrast(ink, example.colour ?? example.paint) >= 3)
    assert.deepEqual(other, { colours: { primary: ink } })
  }
  assert.deepEqual(apparelExamples(brand, []), [])
  assert.deepEqual(vehicleExamples(brand, []), [])
})

test('a centre print survives a switch to a zip hoodie, export and a return to the T-shirt', () => {
  const example = brand.apparel.designs.find(({ product }) => product === 't-shirt')
  const original = apparelDesignProject(brand, example, { logos })
  original.layers[0].locked = true
  original.layers[1].visible = false
  const hoodie = validateApparelProject(json(changeGarment(original, 'zip-hoodie')))
  assert.equal(apparelLayerStatus(hoodie, hoodie.layers[0]).placed, false)
  const png = 'data:image/png;base64,iVBORw0KGgo='
  const views = { front: png, back: png }
  const sheet = apparelReviewSvg(hoodie, { views })
  assert.match(sheet, /Unplaced · Locked/)
  assert.match(sheet, /Hidden/)
  assert.match(sheet, /Centre front/)
  assert.throws(() => apparelReviewSvg(hoodie, { views: { ...views, right: 'invalid' } }), /renders/)
  assert.deepEqual(changeGarment(hoodie, 't-shirt'), original)
  assert.equal(apparelDesignProblems({ apparel: { designs: [{ ...example, product: 'polo' }] } }).length, 1)
})
