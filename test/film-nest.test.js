// Pieces laid on a roll of film: nothing overlaps or hangs over, the gap is kept, and shapes that
// interlock take less film than their boxes would.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import ClipperLib from 'clipper-lib'
import { cutOutline, nestFilm } from '../src/mockups/film-nest.js'

const box = (w, h) => ({ outline: [[0, 0], [w, 0], [w, h], [0, h]] })
const triangle = { outline: [[0, 0], [600, 0], [0, 600]] }
const ell = { outline: [[0, 0], [600, 0], [600, 150], [150, 150], [150, 600], [0, 600]] }
const turned = (points, degrees) => points.map(([x, y]) => [[x, y], [-y, x], [-x, -y], [y, -x]][degrees / 90])
const shapeAt = (pieces, { piece, x, y, turn }) => turned(pieces[piece].outline, turn).map(([a, b]) => ({ X: Math.round((a + x) * 100), Y: Math.round((b + y) * 100) }))
const { Clipper, ClipperOffset, JoinType, EndType, PolyType, ClipType, PolyFillType } = ClipperLib
const overlap = (a, b, gap) => {
  const offset = new ClipperOffset(2, 5), wide = [], out = [], clipper = new Clipper()
  offset.AddPath(a, JoinType.jtRound, EndType.etClosedPolygon)
  offset.Execute(wide, gap * 100)
  clipper.AddPaths(wide, PolyType.ptSubject, true); clipper.AddPath(b, PolyType.ptClip, true)
  clipper.Execute(ClipType.ctIntersection, out, PolyFillType.pftNonZero, PolyFillType.pftNonZero)
  return out.reduce((sum, path) => sum + Math.abs(Clipper.Area(path)), 0) / 1e4
}
const sound = (pieces, layout, { width, gap = 0, sets = 1 }) => {
  assert.equal(layout.placed.length, pieces.length * sets)
  const shapes = layout.placed.map((place) => shapeAt(pieces, place))
  for (const shape of shapes) for (const { X, Y } of shape) assert.ok(X >= -3 && X <= width * 100 + 3 && Y >= -3 && Y <= layout.length * 100 + 3, `${X / 100}, ${Y / 100} is on the film`)
  shapes.forEach((a, i) => shapes.slice(i + 1).forEach((b) => assert.ok(overlap(a, b, Math.max(0, gap - 0.5)) < 1, `${overlap(a, b, gap - 0.5)} mm² too near`)))
  assert.ok(layout.used > 0 && layout.used <= 1.0001)
}

test('boxes fill the width, and one as wide as the film still fits', async () => {
  const pieces = [box(1370, 500), box(685, 300), box(300, 685)]
  const layout = await nestFilm(pieces, { width: 1370 })
  sound(pieces, layout, { width: 1370 })
  assert.ok(Math.abs(layout.length - 800) < 1, `${layout.length}`)
  assert.ok(layout.used > 0.99)
})

test('shapes that fit into one another do', async () => {
  const two = await nestFilm([triangle, triangle], { width: 620 })
  sound([triangle, triangle], two, { width: 620 })
  assert.ok(two.length < 700, `two triangles make a square: ${two.length}`)
  const pieces = [ell, ell, box(400, 400), box(420, 420)]
  const layout = await nestFilm(pieces, { width: 800, gap: 10 })
  sound(pieces, layout, { width: 800, gap: 10 })
  assert.ok(layout.length < 1250, `${layout.length}`)
})

test('more vehicles take more film, less than in proportion, and the answer repeats', async () => {
  const pieces = [triangle, ell, box(700, 90), box(240, 240)], width = 1370, gap = 6
  const one = await nestFilm(pieces, { width, gap }), four = await nestFilm(pieces, { width, gap, sets: 4 })
  sound(pieces, one, { width, gap }); sound(pieces, four, { width, gap, sets: 4 })
  assert.ok(four.length > one.length && four.length < one.length * 4)
  assert.deepEqual(new Set(four.placed.filter(({ piece }) => piece === 1).map(({ set }) => set)), new Set([0, 1, 2, 3]))
  assert.deepEqual(await nestFilm(pieces, { width, gap, sets: 4 }), four)
})

test('nothing to lay, a piece too wide, and a stopped search', async () => {
  assert.deepEqual(await nestFilm([], { width: 1000 }), { placed: [], length: 0, used: 0 })
  assert.equal(await nestFilm([box(1200, 1100)], { width: 1000 }), null)
  const stop = new AbortController()
  stop.abort()
  assert.equal(await nestFilm([ell, triangle], { width: 1000, signal: stop.signal }), null)
})

const picture = (width, height, inked) => ({ width, height, data: Uint8ClampedArray.from({ length: width * height * 4 }, (_, i) => (i % 4 === 3 && inked((i >> 2) % width, Math.floor((i >> 2) / width)) ? 255 : 0)) })
const area = (points) => Math.abs(points.reduce((sum, [x, y], i) => { const [a, b] = points[(i + 1) % points.length]; return sum + x * b - a * y }, 0) / 2)

test('a mark is cut once round, its edge outside the artwork', () => {
  // A disc in a square: rounder than its box, never nearer than the edge.
  const disc = cutOutline(picture(100, 100, (x, y) => Math.hypot(x - 49.5, y - 49.5) < 50), { width: 400, height: 400, edge: 10 })
  assert.ok(disc.length < 60 && area(disc) < 420 * 420 * 0.84 && area(disc) > Math.PI * 209 ** 2, `${disc.length} corners, ${area(disc)}`)
  // Letters apart from one another are one piece.
  const words = cutOutline(picture(200, 40, (x) => x % 40 < 30), { width: 1000, height: 200, edge: 10 })
  assert.ok(area(words) > 950 * 200 && words.every(([x, y]) => x >= 0 && x <= 1020 && y >= 0 && y <= 220))
  // So are two marks at opposite corners, and nothing at all is its box.
  assert.ok(area(cutOutline(picture(100, 100, (x, y) => (x < 10 && y < 10) || (x > 89 && y > 89)), { width: 500, height: 500, edge: 5 })) < 510 * 510 * 0.5)
  assert.deepEqual(cutOutline(picture(10, 10, () => false), { width: 100, height: 50, edge: 5 }), [[0, 0], [110, 0], [110, 60], [0, 60]])
})
