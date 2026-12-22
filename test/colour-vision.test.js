// The colour-blind preview, the manuals a brand is offered, and even rows of cards.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { COLOUR_VISION, closePairs, colourDistance, mergedPairs, seenAs } from '../src/engine/colour-vision.js'
import { evenColumns } from '../src/app/colours.js'
import { manualsOf } from '../src/app/brand-manuals.js'

test('greys stay as they are with every kind of sight, and the matrices keep white white', () => {
  for (const { id, matrix } of COLOUR_VISION) {
    for (const row of [0, 3, 6]) assert.ok(Math.abs(matrix[row] + matrix[row + 1] + matrix[row + 2] - 1) < 1e-5, `${id} ${row}`)
    for (const grey of ['#FFFFFF', '#808080', '#000000']) assert.equal(seenAs(grey, id), grey)
  }
})

test('red and green run together for the green-blind, not for the blue-blind', () => {
  const entries = [{ name: 'Red', hex: '#B5522B' }, { name: 'Green', hex: '#6E7F22' }, { name: 'Navy', hex: '#10204A' }]
  assert.deepEqual(mergedPairs(entries, 'deutan').map((pair) => pair.map(({ name }) => name)), [['Red', 'Green']])
  assert.deepEqual(mergedPairs(entries, 'tritan'), [])
  assert.ok(Math.abs(colourDistance('#000000', '#FFFFFF') - 1) < 1e-3)
  // Two colours that look alike to everybody are not blamed on colour blindness.
  const greys = [{ hex: '#D9DCDF' }, { hex: '#CFD2D4' }]
  assert.deepEqual(mergedPairs(greys, 'grey'), [])
  assert.equal(closePairs(greys).length, 1)
  assert.equal(closePairs(entries).length, 0)
})

test('a brand is offered only the historical manuals it is rebuilt from', () => {
  assert.deepEqual(manualsOf(JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url), 'utf8'))), [])
  assert.deepEqual(manualsOf(null), [])
  const [family] = manualsOf({ signatures: [{ sources: [{ book: 'general', page: 'G01' }] }] })
  assert.ok(family.books.includes('general') && !family.books.includes('hydro'))
})

test('cards are set in even rows', () => {
  assert.deepEqual([1, 4, 7, 8, 9, 12, 15].map((count) => evenColumns(count, 7)), [1, 4, 7, 4, 5, 6, 5])
})
