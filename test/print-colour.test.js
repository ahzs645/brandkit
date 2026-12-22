// Screen colours in process inks, by the profiles that come with brandkit.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import * as lcms from '../src/print/lcms/lcms.min.js'
import { PRINT_CONDITIONS, deltaE, inksOf, matchOf, printColours } from '../src/print/print-colour.js'

const at = (path) => fileURLToPath(new URL('../src/print/' + path, import.meta.url))
const engine = await lcms.instantiate({ locateFile: () => at('lcms/lcms.wasm') })
const press = ({ file }) => printColours({ lcms, engine, profile: new Uint8Array(readFileSync(at('profiles/' + file))) })

test('CIEDE2000 agrees with the published examples', () => {
  // Sharma, Wu and Dalal (2005), table 1.
  for (const [a, b, wanted] of [
    [[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425], [[50, 0, 0], [50, -1, 2], 2.3669], [[50, 2.49, -0.001], [50, -2.49, 0.0011], 7.2195],
    [[50, 2.5, 0], [73, 25, -18], 27.1492], [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644], [[2.0776, 0.0795, -1.135], [0.9033, -0.0636, -0.5514], 0.9082]
  ]) assert.ok(Math.abs(deltaE(a, b) - wanted) < 1e-4, `${a} ${b}: ${deltaE(a, b)}`)
})

test('every condition prints white as paper, black dark, and says what it cannot match', () => {
  for (const condition of PRINT_CONDITIONS) {
    const colours = press(condition)
    assert.ok(colours.name.length > 5)
    assert.deepEqual(colours.separate('#ffffff').inks, [0, 0, 0, 0])
    assert.equal(colours.separate('#ffffff').printed, '#FFFFFF')
    const black = colours.separate('#000000')
    assert.ok(black.inks[3] > 70 && black.ink > 180 && black.ink <= 400, `${condition.id}: ${black.inks}`)
    const green = colours.separate('#00ff00')
    assert.equal(matchOf(green.difference).id, 'far')
    assert.ok(colours.separate('#ffffff').difference < 0.5)
    colours.close()
  }
})

test('a colour the press can reach comes back close, in whole percentages', () => {
  const colours = press(PRINT_CONDITIONS[0])
  for (const hex of ['#1F4E46', '#8A6E4B', '#C9D8C5', '#7A3B2E']) {
    const { inks, ink, printed, difference } = colours.separate(hex)
    assert.ok(inks.every((value) => Number.isInteger(value) && value >= 0 && value <= 100))
    assert.equal(ink, inks.reduce((sum, value) => sum + value, 0))
    assert.match(printed, /^#[0-9A-F]{6}$/)
    assert.equal(matchOf(difference).id, 'close', `${hex} becomes ${printed}, ${difference}`)
  }
  // The same recipe looks different on another paper.
  const { inks, printed } = colours.separate('#1F4E46')
  assert.notEqual(press(PRINT_CONDITIONS[3]).proof(inks, '#1F4E46').printed, printed)
  assert.ok(colours.proof([0, 0, 0, 50], '#1F4E46').difference > 10)
})

test('recipes are read however a brand writes them', () => {
  assert.deepEqual(inksOf('C81 M54 Y68 K9'), [81, 54, 68, 9])
  assert.deepEqual(inksOf('Y100 C50'), [50, 0, 100, 0])
  assert.deepEqual(inksOf('c: 10, k: 5.5'), [10, 0, 0, 5.5])
  assert.deepEqual(inksOf('0 / 20 / 100 / 0'), [0, 20, 100, 0])
  for (const none of [undefined, '', 'Pantone 376', '10 20 30']) assert.equal(inksOf(none), null)
})

test('a file that is no CMYK profile is refused in words', () => {
  const read = (profile) => () => printColours({ lcms, engine, profile })
  assert.throws(read(new Uint8Array(20)), /not a colour profile/)
  const bytes = new Uint8Array(readFileSync(at('profiles/' + PRINT_CONDITIONS[0].file)))
  assert.throws(read(bytes.slice(0, 200)), /could not be read|cannot be used/)
  // Its space changed to RGB.
  const other = bytes.slice()
  other.set([0x52, 0x47, 0x42, 0x20], 16)
  assert.throws(read(other), /not for CMYK/)
})
