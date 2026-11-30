// A brand's own clothing designs (`apparel.designs`): checked with the brand, and opened as a
// mockup the Clothing tab accepts, the same way vehicle liveries and device mockups are.
import test from 'node:test'
import assert from 'node:assert/strict'
import { apparelDesignProblems, apparelDesignProject, apparelDesigns } from '../src/mockups/apparel-design.js'
import { apparelLayerStatus, validateApparelProject } from '../src/mockups/apparel-layout.js'

const brand = {
  colours: { navy: '#14213d', paper: '#ffffff' }, roles: { primary: 'navy' },
  apparel: { designs: [{
    id: 'staff-hoodie', label: 'Staff hoodie', product: 'zip-hoodie', colour: 'primary', size: 'L',
    layers: [
      { name: 'Chest', logo: 'symbol/white', area: 'left-chest', method: 'embroidery', width: 70 },
      { name: 'Back', area: 'back', width: 240, y: -20, rotation: 0 }
    ]
  }] }
}
const logos = [{ id: 'full/white' }, { id: 'symbol/white' }]

test('a well-formed clothing design has no problems; a brand without one has none either', () => {
  assert.deepEqual(apparelDesignProblems(brand), [])
  assert.deepEqual(apparelDesignProblems({}), [])
  assert.equal(apparelDesigns({}).length, 0)
  assert.equal(apparelDesigns(brand).length, 1)
})

test('clothing design problems are reported as sentences', () => {
  const bad = { colours: {}, apparel: { designs: [
    { id: 'Bad Id', product: 'tee', colour: 'mauve', size: 'XS', layers: [{ area: 'pocket', width: 2, method: 'laser' }] },
    { id: 'twice', layers: [] }, { id: 'twice' }
  ] } }
  const problems = apparelDesignProblems(bad).join('\n')
  for (const fragment of ['`id` of lowercase', '`product` brandkit does not have', '`colour` that is not a colour', '`size` that is not one of', '`pocket`', '`width` in millimetres', '`method`', 'same `id`']) {
    assert.match(problems, new RegExp(fragment.replace(/[`()]/g, '.')), fragment)
  }
  assert.deepEqual(apparelDesignProblems({ apparel: { designs: 'no' } }), ['`apparel.designs` must be a list.'])
})

test('a clothing design opens as a valid mockup with its colour, size and placed layers', () => {
  const project = apparelDesignProject(brand, brand.apparel.designs[0], { logos, aspectOf: () => 3 })
  const valid = validateApparelProject({ ...project, design: 'staff-hoodie' }, { logos: logos.map((logo) => logo.id) })
  assert.equal(valid.colour, '#14213d')
  assert.equal(valid.size, 'L')
  assert.equal(valid.design, 'staff-hoodie')
  assert.deepEqual(valid.layers.map((layer) => [layer.name, layer.logo, layer.area, layer.method, layer.widthMm]), [
    ['Chest', 'symbol/white', 'left-chest', 'embroidery', 70],
    ['Back', 'full/white', 'back', 'print', 240]
  ])
  assert.equal(valid.layers[1].yMm, -20)
  for (const layer of valid.layers) assert.equal(apparelLayerStatus(valid, layer).placed, true)
})

test('a design layer too large for its area is fitted, and an unknown logo falls back', () => {
  const design = { id: 'big', layers: [{ logo: 'gone/logo', area: 'left-chest', width: 500 }] }
  const project = apparelDesignProject(brand, design, { logos, aspectOf: () => 3 })
  assert.equal(project.layers[0].logo, 'full/white')
  assert.ok(project.layers[0].widthMm <= 110)
  assert.equal(apparelLayerStatus(project, project.layers[0]).placed, true)
})

test('clothing uses the vehicles’ backdrops: older mockups open on Studio, unknown ones are refused', () => {
  const project = apparelDesignProject({ ...brand }, { id: 'x', backdrop: 'dark', layers: [] }, { logos })
  assert.equal(project.backdrop, 'dark')
  const { backdrop: _, ...older } = project
  assert.equal(validateApparelProject(older).backdrop, 'studio')
  assert.equal(validateApparelProject({ ...project, backdrop: 'brand' }).backdrop, 'brand')
  assert.throws(() => validateApparelProject({ ...project, backdrop: 'beach' }), /backdrop/)
  assert.match(apparelDesignProblems({ apparel: { designs: [{ id: 'y', backdrop: 'beach' }] } }).join(), /backdrop/)
})
