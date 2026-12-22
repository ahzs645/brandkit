import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'

// The arithmetic only: the module's stylesheet is for a browser.
const source = readFileSync(new URL('../src/ui/overlay-scroll.js', import.meta.url), 'utf8').replace(/^import .*\.css'$/m, '')
const { thumbOf, offsetFor } = await import(`data:text/javascript,${encodeURIComponent(source)}`)

test('a thumb is as long as the part in view, and never too short to take hold of', () => {
  assert.deepEqual(thumbOf({ view: 500, content: 1000, offset: 0, rail: 500 }), { length: 250, start: 0 })
  assert.deepEqual(thumbOf({ view: 500, content: 1000, offset: 500, rail: 500 }), { length: 250, start: 250 })
  assert.equal(thumbOf({ view: 500, content: 500000, offset: 0, rail: 500 }).length, 36)
  // Pulled past either end, it stays on its rail.
  assert.equal(thumbOf({ view: 500, content: 1000, offset: -40, rail: 500 }).start, 0)
  assert.equal(thumbOf({ view: 500, content: 1000, offset: 560, rail: 500 }).start, 250)
  assert.equal(thumbOf({ view: 500, content: 501, offset: 0, rail: 500 }), null, 'nothing to scroll')
})

test('dragging the thumb the length of its rail scrolls from start to end', () => {
  assert.equal(offsetFor({ view: 500, content: 1500, rail: 500, length: 100, from: 0, moved: 400 }), 1000)
  assert.equal(offsetFor({ view: 500, content: 1500, rail: 100, length: 100, from: 7, moved: 400 }), 7)
})

test('no stylesheet keeps room for a scrollbar', () => {
  const sheets = readdirSync(new URL('../src/', import.meta.url), { recursive: true }).filter((file) => file.endsWith('.css') && !file.endsWith('overlay-scroll.css'))
  assert.ok(sheets.length > 20)
  for (const file of sheets) assert.doesNotMatch(readFileSync(new URL(`../src/${file}`, import.meta.url), 'utf8'), /scrollbar-gutter/, file)
})
