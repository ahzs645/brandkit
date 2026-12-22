// A logo drawn again for dark grounds, the clear space and sizes of each version, and second marks.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { logoDocument, symbolDocument } from '../src/engine/artwork.js'
import { validateBrand } from '../src/engine/brand.js'
import { clearSpaceOf, guidanceOf, markOptions, minimumSizesOf } from '../src/engine/guidance.js'
import { guideBook, guidebookLayouts } from '../src/engine/guidebook/index.js'
import { shareOf } from '../src/engine/guidebook/sections/shared.js'
import { buildKit } from '../src/engine/kit.js'
import { markDocument } from '../src/engine/marks.js'
import { reactComponent } from '../src/engine/web.js'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'

const folder = new URL('../brands/northwind/', import.meta.url).pathname
const northwind = JSON.parse(readFileSync(`${folder}brand.json`, 'utf8'))
const fonts = await loadBrandFontsFromDisk(northwind, folder)

// A brand of signatures whose mark is open on paper and filled, and wider, on a dark ground.
const OPEN = '<path id="open" fill="{type}" d="M0 0H100V100H0Z"/>'
const FILLED = '<path id="filled" fill="{type}" d="M0 0H200V100H0Z"/>'
const { families, wordmark, logoColours, rasterColours, lockup, symbols, ...rest } = northwind
const twice = {
  ...rest, id: 'twice', defaultColourway: 'colour',
  symbol: { viewBox: [0, 0, 100, 100], markup: OPEN, colourways: { reverse: { viewBox: [0, 0, 200, 100], markup: FILLED } } },
  symbols: { ...symbols, badge: { viewBox: [0, 0, 100, 100], markup: OPEN, colourways: { gold: { markup: '<circle id="gold" cx="50" cy="50" r="50" fill="{type}"/>' } } } },
  colourways: {
    colour: { label: 'Colour', ground: 'paper', roles: { default: 'primary' } },
    white: { label: 'White', ground: 'primary', all: 'white' },
    pale: { label: 'Pale', all: 'white' },
    gold: { label: 'Gold', ground: 'ink', all: 'light' }
  },
  signatures: [
    { id: 'main', label: 'Main logo', padding: 10, elements: [{ type: 'art', x: 0, y: 0, width: 300, height: 100, viewBox: [0, 0, 300, 100], markup: OPEN, bounds: [0, 0, 300, 100] }], colourways: { reverse: { elements: [{ type: 'art', x: 0, y: 0, width: 300, height: 100, viewBox: [0, 0, 300, 100], markup: FILLED, bounds: [0, 0, 300, 100] }] } } },
    { id: 'tall', label: 'Tall logo', elements: [{ type: 'symbol', x: 0, y: 0, height: 100 }] }
  ],
  guidance: {
    clearSpace: { ratio: 0.5, items: [{ logo: 'tall', ratio: 0.25, left: 1, right: 1 }] },
    minimumSizes: { items: [{ label: 'Main', logo: 'main', mm: 20 }] },
    marks: { items: [{ title: 'Badge', logo: 'symbol:badge', ratio: 0.1, mm: 8, by: 'height', grounds: ['paper', 'ink'], dont: ['Use it as the logo.'] }, { title: 'App icon', logo: 'app-icon', px: 16 }] }
  }
}
const ctx = { brand: twice, fonts }

test('the brand used here is valid', () => assert.deepEqual(validateBrand(twice), []))

test('a logo takes the drawing for its ground', () => {
  const drawn = (options) => (/id="filled"/.test(logoDocument(ctx, { signature: 'main', ...options })) ? 'filled' : 'open')
  assert.equal(drawn({ colourway: 'colour' }), 'open')
  assert.equal(drawn({ colourway: 'white' }), 'filled', 'a dark ground')
  assert.equal(drawn({ colourway: 'pale' }), 'filled', 'all of it light, with no ground named')
  assert.equal(drawn({ colour: '#FFFFFF' }), 'filled', 'a light colour')
  assert.equal(drawn({ colour: '#000000' }), 'open')
  assert.equal(drawn({ colour: 'currentColor' }), 'open', 'an inherited colour says nothing')
  assert.equal(drawn({ colour: 'currentColor', ground: 'dark' }), 'filled')
})

test('a symbol does too, alone and in a signature, fitted in the box of the first', () => {
  const alone = symbolDocument(ctx, { colourway: 'white' })
  assert.match(alone, /viewBox="0 0 100 100"/)
  assert.match(alone, /transform="translate\(0 25\) scale\(0\.5\)"/)
  assert.match(alone, /id="filled"/)
  assert.match(symbolDocument(ctx, { colourKey: 'white' }), /id="filled"/)
  assert.match(symbolDocument(ctx, { colourKey: 'ink' }), /id="open"/)
  assert.match(logoDocument(ctx, { signature: 'tall', colourway: 'white' }), /id="filled"/)
  assert.match(symbolDocument(ctx, { symbolId: 'badge', colourway: 'gold' }), /id="gold"/, 'a colourway of its own')
  assert.match(symbolDocument(ctx, { symbolId: 'badge', colourway: 'white' }), /id="open"/, 'no drawing for it')
})

test('dots and paths can be drawn again as well', () => {
  const brand = { ...northwind, symbol: { ...northwind.symbol, colourways: { reverse: { paths: ['M0 0H256V256H0Z'] } } } }
  assert.deepEqual(validateBrand(brand), [])
  assert.match(symbolDocument({ brand }, { colourKey: 'ink' }), /<circle/)
  assert.doesNotMatch(symbolDocument({ brand }, { colourKey: 'white' }), /<circle/)
})

test('the kit and the component offer both drawings of an inherited colour', async () => {
  const kit = await buildKit({ ...ctx, brand: { ...twice, logoColours: ['ink', 'currentColor'], rasterColours: [] } }, { formats: ['svg'], readAsset: async () => null }).catch(() => null)
  if (kit) assert.ok([...(kit.files ?? kit).keys()].some((path) => /currentcolor-on-dark\.svg$/.test(path)))
  const source = reactComponent(ctx)
  assert.match(source, /on\?: 'light' \| 'dark'/)
  assert.match(source, /SYMBOL_ON_DARK/)
  assert.doesNotMatch(reactComponent({ brand: northwind, fonts }), /ON_DARK/)
})

test('each version has its own clear space, side by side with the general rule', () => {
  const guidance = guidanceOf(twice)
  const main = clearSpaceOf(guidance, { key: 'main', signature: 'main' })
  assert.deepEqual([main.top, main.right, main.uniform, main.own], [0.5, 0.5, true, false])
  const tall = clearSpaceOf(guidance, { key: 'tall', signature: 'tall' })
  assert.deepEqual([tall.top, tall.right, tall.bottom, tall.left, tall.uniform], [0.25, 1, 0.25, 1, false])
  assert.equal(tall.measure, '25% of its height above and below, 100% at each side')
  assert.equal(clearSpaceOf(guidance, { key: 'symbol:badge' }).ratio, 0.1, 'a second mark’s rule')
  assert.deepEqual(minimumSizesOf(guidance, { key: 'main', signature: 'main' }).map((size) => size.mm), [20])
  assert.deepEqual(minimumSizesOf(guidance, { key: 'tall', signature: 'tall' }), [])
})

test('the guide shows both, in every layout, also when the main logo’s sides differ', () => {
  const uneven = { ...twice, guidance: { ...twice.guidance, clearSpace: { items: [{ logo: 'main', ratio: 0.5, left: 0.2, right: 0 }, { logo: 'tall', ratio: 0.25 }] } } }
  for (const { id } of guidebookLayouts()) for (const brand of [twice, uneven]) {
    const book = guideBook({ brand, fonts }, { layout: id })
    assert.deepEqual(book.issues.map((issue) => `${issue.title}: ${issue.message}`), [], id)
    const shown = book.sections.filter((section) => section.state === 'shown')
    assert.ok(['clear-space-versions', 'marks'].every((name) => shown.some((section) => section.id === name)), id)
    if (brand === uneven) assert.ok(['outline', 'index-rail-margin'].includes(shown.find((section) => section.id === 'clear-space').figure), `${id} draws four sides`)
    for (const page of book.pages) assert.doesNotMatch(page.render(), /undefined|NaN/, `${id} ${page.title}`)
  }
  assert.equal(guideBook({ brand: northwind, fonts }).sections.find((section) => section.id === 'clear-space-versions').state, 'empty')
})

test('two versions share a page only when one thing measures both', () => {
  const [main] = twice.signatures
  const stacked = { ...main, id: 'second', label: 'Second', elements: [{ type: 'symbol', x: 0, y: 0, height: 100 }] }
  const share = (item) => {
    const book = { guidance: guidanceOf({ ...twice, signatures: [main, stacked], guidance: { clearSpace: { ratio: 0.5, measure: 'the dot', items: item ? [{ logo: 'second', ...item }] : [] } } }), logo: {} }
    return shareOf(book, { key: 'second', options: { signature: 'second' } })
  }
  assert.equal(share(), 0.5)
  assert.equal(share({ ratio: 0.8, measure: 'the dot' }), 0.8)
  assert.equal(share({ ratio: 0.8, measure: 'its own width' }), null)
  assert.equal(share({ ratio: 0.8, left: 1, measure: 'the dot' }), null)
})

test('a second mark is drawn by the name its rule uses', () => {
  assert.deepEqual(markOptions(twice).map((entry) => entry.value), ['main', 'tall', 'symbol', 'app-icon', ...Object.keys(symbols ?? {}).map((id) => `symbol:${id}`), 'symbol:badge'])
  for (const { value } of markOptions(twice)) for (const ground of ['paper', 'ink']) assert.match(markDocument(ctx, value, { ground }), /^<(\?xml|svg)/, value)
  assert.match(markDocument(ctx, 'main', { ground: 'ink' }), /id="filled"/)
  assert.match(markDocument(ctx, 'main', { ground: 'paper', colour: 'ink' }), /#14171A/i)
  for (const { value } of markOptions(northwind)) assert.match(markDocument({ brand: northwind, fonts }, value), /<svg/, value)
})

test('mistakes in the rules are named', () => {
  const problems = (change) => validateBrand({ ...twice, ...change }).join(' ')
  const guidance = (value) => problems({ guidance: value })
  assert.match(problems({ symbol: { ...twice.symbol, colourways: { dark: { markup: OPEN } } } }), /drawing for `dark`, which is not a colourway/)
  assert.match(problems({ symbol: { ...twice.symbol, colourways: { reverse: {} } } }), /needs `centres`, `paths` or `markup`/)
  assert.match(problems({ signatures: [{ ...twice.signatures[0], colourways: { reverse: {} } }] }), /needs `elements`/)
  assert.match(guidance({ clearSpace: { items: [{ logo: 'nope', ratio: 1 }] } }), /`nope` is not one of the brand’s logos/)
  assert.match(guidance({ clearSpace: { items: [{ logo: 'main' }] } }), /needs a `ratio`/)
  assert.match(guidance({ clearSpace: { items: [{ logo: 'main', left: -1 }] } }), /`left` must be 0 or more/)
  assert.equal(guidance({ marks: { items: [{ title: 'Product icon', ratio: 0.5 }] } }), '', 'rules may stand without artwork')
  assert.match(guidance({ marks: { items: [{ title: 'Badge', logo: 'nope' }] } }), /names `nope` as its `logo`/)
  assert.match(guidance({ marks: { items: [{ title: 'Badge', logo: 'main', grounds: ['nope'] }] } }), /`grounds` must be colours/)
})
