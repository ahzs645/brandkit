// The Colour tab's palette entries carry a plain-words note and ten shades, the colour itself at 500.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { colourEntries, paletteShades } from '../src/app/colours.js'

const northwind = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url)))

test('every palette entry has a note and ten shades with its own value at 500', () => {
  const entries = paletteShades(northwind)
  assert.equal(entries.length, colourEntries(northwind).length)
  for (const entry of entries) {
    assert.ok(entry.note, `${entry.key} has a note`)
    assert.equal(entry.shades.length, 10)
    assert.equal(entry.shades.find((shade) => shade.stop === 500).hex, entry.hex.toUpperCase())
  }
})

test('a brand without colour notes falls back to role sentences, and a colour with no role to none', () => {
  const brand = { colours: { a: '#123456', b: '#abcdef' }, roles: { primary: 'a' } }
  const [a, b] = paletteShades(brand)
  assert.match(a.note, /lead brand colour/)
  assert.equal(b.note, null)
  assert.equal(b.shades.length, 10)
})
