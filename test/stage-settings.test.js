import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PLAIN_LIGHT, SETTINGS, SETTING_IDS, STAGE_RADIUS, blend, groundPieces, hazeAt, isSetting, settingLook } from '../src/mockups/stage-settings.js'
import { BACKDROPS, validBackdrop } from '../src/mockups/vehicle-layout.js'
import { backdrop } from '../src/mockups/vehicle-artwork.js'

const northwind = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url), 'utf8'))
const channels = (hex) => [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16))

test('settings are backdrops a saved mockup keeps, with a gradient for 2D views and Clothing', () => {
  for (const id of SETTING_IDS) {
    assert.ok(validBackdrop(id) && BACKDROPS.includes(id))
    const look = backdrop(id, northwind)
    assert.deepEqual(look, settingLook(id))
    assert.equal(look.setting, id)
    assert.match(look.top, /^#[0-9a-f]{6}$/)
    assert.match(look.bottom, /^#[0-9a-f]{6}$/)
    assert.ok(look.shadow > 0 && look.shadow < 1)
  }
  assert.ok(!validBackdrop('beach') && !isSetting('toString'))
})

test('the plain backgrounds look as they always did', () => {
  assert.deepEqual(backdrop('studio', northwind), { top: '#f7f8fa', bottom: '#d6dbe1', shadow: 0.22, ground: null, light: 1 })
  assert.deepEqual(backdrop('dark', northwind), { top: '#343a42', bottom: '#0f1114', shadow: 0.55, ground: null, light: 0.85 })
  assert.deepEqual(backdrop('outdoor', northwind), { top: '#9fc3e6', bottom: '#eef3f6', shadow: 0.42, ground: '#8d9196', light: 1.1 })
  assert.deepEqual(backdrop('transparent', northwind), { top: null, bottom: null, shadow: 0, ground: null, light: 1 })
  assert.deepEqual(backdrop('#e4ebf2', northwind), { top: '#e4ebf2', bottom: '#e4ebf2', shadow: 0.2, ground: null, light: 1 })
  assert.deepEqual(PLAIN_LIGHT.sun, { colour: '#fffaf2', intensity: 3.4, position: [-4, 9, 6] })
  assert.deepEqual(PLAIN_LIGHT.fill, { colour: '#fffaf2', intensity: 3.4, position: [-4, 9, -6] })
})

test('a setting’s light is gentle, and reaches both sides of the vehicle', () => {
  for (const [id, { lights: { sun, fill }, light }] of Object.entries(SETTINGS)) {
    for (const { colour, intensity } of [sun, fill]) {
      const [low, high] = [Math.min(...channels(colour)), Math.max(...channels(colour))]
      assert.ok(low / high > 0.87, `${id}: ${colour} would tint the brand’s colours`)
      assert.ok(intensity > 2.7 && intensity < 3.9, id)
    }
    assert.ok(sun.position[2] > 0 && fill.position[2] < 0, id)
    assert.ok(fill.intensity / sun.intensity > 0.8, id)
    assert.ok(light >= 0.85 && light <= 1.15, id)
  }
})

test('the ground fades into the haze, and is the same every time', () => {
  assert.equal(hazeAt(0), 0)
  assert.equal(hazeAt(STAGE_RADIUS), 1)
  assert.ok(hazeAt(30) < hazeAt(100))
  assert.equal(blend('#000000', '#ffffff', 0.5), '#808080')
  for (const { surface, floor } of Object.values(SETTINGS)) {
    const pieces = groundPieces(surface, floor)
    assert.deepEqual(groundPieces(surface, floor), pieces)
    for (const [x0, x1, z0, z1, colour] of pieces) {
      assert.ok(x0 < x1 && z0 < z1)
      assert.match(colour, /^#[0-9a-f]{6}$/)
    }
    assert.ok(groundPieces(surface, floor, true).length <= pieces.length)
  }
})

test('the widest vehicle stands inside its lane, clear of the parking bays', () => {
  const half = 1.3, under = (surface) => groundPieces(surface, '#808080').filter(([, , z0, z1]) => z1 > -half && z0 < half)
  assert.ok(under('road').every(([x0, x1]) => x1 - x0 > 100), 'only the road itself is under the vehicle')
  assert.equal(under('asphalt').length, 0)
})
