import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shareAbove } from '../src/app/visible.js'

const pixels = (...colours) => Uint8ClampedArray.from(colours.flat())

test('artwork is measured against the ground it is shown on', () => {
  assert.equal(shareAbove(pixels([255, 255, 255, 255], [255, 255, 255, 255]), [255, 255, 255]), 0)
  assert.equal(shareAbove(pixels([0, 0, 0, 255], [255, 255, 255, 255]), [255, 255, 255]), 0.5)
  assert.equal(shareAbove(pixels([255, 255, 255, 255]), [0, 26, 51]), 1)
})

test('empty pixels are ground, not lost artwork', () => {
  assert.equal(shareAbove(pixels([0, 0, 0, 255], [255, 255, 255, 0]), [255, 255, 255]), 1)
})
