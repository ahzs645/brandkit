// The logo misuse tiles, the guide's misuse page and the kit's guidelines/misuse files: each is
// drawn from the brand's real logo, with the fault as geometry that SVG, PNG and PDF all keep.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import { lockup } from '../src/engine/artwork.js'
import { guidePages, misusePage } from '../src/engine/guide.js'
import { MISUSE_IDS } from '../src/engine/guidelines.js'
import { planKit } from '../src/engine/kit.js'
import { CROSS_RED, MISUSE_TILE, hasMisuse, misuseExamples, placementExamples, primaryLogo, svgTransform } from '../src/engine/misuse.js'

const northwind = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url), 'utf8'))

// A signature brand whose policy allows three colours only: the recolour tile must still draw.
const fixed = {
  id: 'fixed', name: 'Fixed identity',
  colours: { green: '#006633', black: '#000000', white: '#FFFFFF' },
  roles: { ink: 'black', paper: 'white', primary: 'green', reverse: 'white' },
  colourways: { primary: { all: 'green', ground: 'white' }, reverse: { all: 'white', ground: 'green' } },
  defaultColourway: 'primary',
  logoPolicy: { allowedColours: ['green', 'black', 'white'], allowInheritedColour: false, standaloneSymbol: false },
  signatures: [{ id: 'complete', padding: 10, elements: [{ type: 'art', bounds: [0, 0, 180, 40], markup: '<path d="M0 0H40V40H0ZM10 10V30H30V10Z" fill="{symbol}" fill-rule="evenodd"/><path d="M60 5H180V35H60Z" fill="{type}"/>' }] }]
}

const firstPath = (art) => /<path[^>]*\sd="([^"]+)"/.exec(art)[1]

test('one tile per misuse, each a valid SVG of the real logo with its fault drawn', () => {
  const tiles = misuseExamples({ brand: northwind })
  assert.deepEqual(tiles.map((tile) => tile.id), MISUSE_IDS)
  const logo = primaryLogo(northwind)
  const d = firstPath(lockup({ brand: northwind }, { ...logo.options, colour: '#14171A' }).art)
  for (const tile of tiles) {
    assert.match(tile.svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" width="480" height="300"/)
    assert.ok(tile.svg.endsWith('</svg>'))
    assert.match(tile.label, /^Don’t .+ the logo\.$/)
    assert.ok(tile.svg.includes(d), `${tile.id} draws the brand's own logo`)
    assert.ok(tile.svg.includes(`fill="${CROSS_RED}"`), `${tile.id} has the red cross`)
    assert.ok(!/filter/.test(tile.svg), `${tile.id} needs no filter, so a PDF keeps it`)
    const image = new Resvg(tile.svg).render()
    assert.equal(image.width, MISUSE_TILE.width)
  }
  const by = Object.fromEntries(tiles.map((tile) => [tile.id, tile.svg]))
  assert.match(by.crop, /clip-path="url\(#misuse-northwind-crop-cut\)"/)
  assert.match(by.opacity, /<g opacity="0\.35">/)
  assert.match(by.recolour, /fill="#D6336C"/)
  assert.doesNotMatch(by.crop, /#D6336C/)
  assert.match(by.distort, /scale\(1\.45 0\.8\)/)
  assert.match(by.effects, /<g opacity="0\.3">/)
  assert.match(by.effects, /paint-order="stroke"/)
  assert.match(by.rotate, /rotate\(-14 240 150\)/)
  // The ground is the brand's paper, which the ink logo reads on.
  assert.match(by.crop, /<rect width="480" height="300" fill="#F5F3EE"\/>/)
})

test('the tiles follow the brand’s own list and order, and `ids` picks some', () => {
  assert.deepEqual(misuseExamples({ brand: { ...northwind, logoMisuse: ['rotate', 'crop'] } }).map((tile) => tile.id), ['rotate', 'crop'])
  assert.deepEqual(misuseExamples({ brand: northwind }, { ids: ['opacity'] }).map((tile) => tile.id), ['opacity'])
  assert.deepEqual(misuseExamples({ brand: { ...northwind, logoMisuse: [] } }), [])
  assert.equal(hasMisuse({ ...northwind, logoMisuse: [] }), false)
  assert.deepEqual(misuseExamples({ brand: { id: 'none', name: 'None', colours: {} } }), [])
})

test('a signature brand gets tiles too, recoloured even though its policy forbids the colour', () => {
  const tiles = misuseExamples({ brand: fixed })
  assert.equal(tiles.length, 6)
  const recolour = tiles.find((tile) => tile.id === 'recolour').svg
  assert.match(recolour, /fill="#D6336C"/)
  assert.match(tiles[0].svg, /fill="#006633"/, 'the logo in its own colourway')
  assert.match(tiles[0].svg, /<rect width="480" height="300" fill="#FFFFFF"\/>/, 'on the colourway’s ground')
})

test('svgTransform turns a demo’s CSS transform into SVG about the tile centre', () => {
  assert.equal(svgTransform('rotate(-14deg)', 240, 150), 'rotate(-14 240 150)')
  assert.equal(svgTransform('scale(1.45, 0.8)', 240, 150), 'translate(240 150) scale(1.45 0.8) translate(-240 -150)')
  assert.equal(svgTransform('none', 0, 0), null)
})

test('the guide ends with a misuse page when the brand names its misuses and has a logo, and not otherwise', () => {
  assert.ok(Array.isArray(northwind.logoMisuse), 'the example brand names its misuses')
  const pages = guidePages({ brand: northwind })
  const last = pages.at(-1)
  assert.equal(last.name, 'Logo misuse')
  assert.equal(last.id, `guide-${String(northwind.guide.pages.length + 1).padStart(2, '0')}`)
  const svg = last.render()
  for (const id of MISUSE_IDS) assert.ok(svg.includes(`-${id}-tile`), `${id} tile on the page`)
  assert.ok(svg.includes(`${String(pages.length).padStart(2, '0')} / ${String(pages.length).padStart(2, '0')}`), 'the folio counts it')
  assert.equal(misusePage({ ...northwind, logoMisuse: [] }), null)
  assert.equal(guidePages({ brand: { ...northwind, logoMisuse: [] } }).length, northwind.guide.pages.length)
  // A brand without the key keeps its guide exactly as it was: no extra page, the folios unchanged.
  const { logoMisuse, ...unnamed } = northwind
  assert.equal(misusePage(unnamed), null)
  assert.equal(guidePages({ brand: unnamed }).length, northwind.guide.pages.length)
  // Nor does a brand whose own guide already has an incorrect-usage page.
  const incorrect = { ...northwind, guide: { ...northwind.guide, pages: [...northwind.guide.pages, { name: 'Incorrect usage', title: 'Don’t.', elements: [] }] } }
  assert.equal(misusePage(incorrect), null)
  // A brand that places the tiles itself gets no second page.
  const own = { ...northwind, guide: { ...northwind.guide, pages: [...northwind.guide.pages, { title: 'Misuse', elements: [{ type: 'misuse', id: 'crop', x: 64, y: 255, width: 400 }] }] } }
  assert.equal(misusePage(own), null)
  assert.match(guidePages({ brand: own }).at(-1).render(), /-crop-tile/)
})

test('the kit carries each tile as guidelines/misuse/<id>.svg under Guidelines', () => {
  const plan = planKit(northwind)
  const tiles = plan.filter((entry) => entry.path.startsWith('guidelines/misuse/'))
  assert.deepEqual(tiles.map((entry) => entry.path), MISUSE_IDS.map((id) => `guidelines/misuse/${id}.svg`))
  for (const entry of tiles) {
    assert.equal(entry.group, 'Guidelines')
    assert.match(entry.make({ brand: northwind }), /^<svg/)
  }
  assert.ok(!planKit({ ...northwind, logoMisuse: [] }).some((entry) => entry.path.startsWith('guidelines/misuse/')))
})

test('how to use: the logo reads on a dark photograph, and the two pairings to avoid do not', () => {
  const [good, bright, dark] = placementExamples({ brand: northwind })
  assert.equal(good.good, true)
  assert.ok(good.ratio >= 4.5, `good ${good.ratio}`)
  assert.ok(bright.ratio < 3 && dark.ratio < 3, `bright ${bright.ratio}, dark ${dark.ratio}`)
  assert.equal(bright.logoHex, '#FFFFFF')
  assert.equal(dark.logoHex, '#14171A')
  const top = placementExamples({ brand: northwind }, { corner: 'top-left' })[0].svg
  const bottom = placementExamples({ brand: northwind }, { corner: 'bottom-left' })[0].svg
  assert.notEqual(top, bottom)
  assert.match(top, /translate\(38\.4 38\.4\)/)
})
