import test from 'node:test'
import assert from 'node:assert/strict'
import { areaBox, drawnPlacement, drawnSize, facesSide, fitWindow, groundAt, markBox, movePlacement, playSwing, pointOnArea, pullPlacement, sideSeen, stretchPlacement, swingPose, turnPlacement, zoomWindow } from '../src/mockups/vector-view.js'
import { apparelFrames, apparelLayerFrom, apparelPlacementOf, createApparelLayer, createApparelProject, fitApparelLayer } from '../src/mockups/apparel-layout.js'

const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b}`)
const left = { name: 'left', x: 64, y: 202, width: 1820, height: 720, density: 300, u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], centre: [0, 0.9] }
const right = { ...left, name: 'right', u: [-1, 0, 0], n: [0, 0, -1] }
const door = { origin: [-0.5, 1.1, 0.9], uAxis: [1, 0, 0], vAxis: [0, 1, 0], normal: [0, 0, 1], width: 1.6, height: 0.5 }
const otherDoor = { ...door, origin: [-0.5, 1.1, -0.9], uAxis: [-1, 0, 0], normal: [0, 0, -1] }

test('artwork is drawn at its real size and place on the side it faces', () => {
  assert.ok(facesSide(left, door) && !facesSide(right, door))
  const box = markBox(left, door, { u: 0.2, v: 0.1, width: 0.8, rotation: 15 }, 4)
  near(box.x, 64 + 910 - 0.3 * 300)
  near(box.y, 202 + 360 - 0.3 * 300)
  near(box.width, 240)
  near(box.height, 60)
  near(box.angle, -15)
  // On the right the vehicle is reversed, and artwork still reads the right way round.
  const reversed = markBox(right, otherDoor, { u: 0, v: 0, width: 0.8, rotation: 0 }, 4)
  near(reversed.x, 64 + 910 + 150)
  near(reversed.angle, 0)
  near(areaBox(left, door).height, 150)
})

test('moving, pulling and turning a mark are the inverse of drawing it', () => {
  for (const [side, area] of [[left, door], [right, otherDoor]]) {
    const start = { u: 0.1, v: -0.05, width: 0.7, rotation: 20 }
    const before = markBox(side, area, start, 3)
    const after = markBox(side, area, movePlacement(side, area, start, 31, -17), 3)
    near(after.x - before.x, 31)
    near(after.y - before.y, -17)
    const from = { x: before.x + 50, y: before.y + 10 }
    near(pullPlacement(before, start, from, { x: before.x + 100, y: before.y + 20 }).width, 1.4)
    // A quarter turn clockwise on paper.
    const turned = turnPlacement(before, start, { x: before.x, y: before.y - 10 }, { x: before.x + 10, y: before.y })
    near(markBox(side, area, turned, 3).angle - before.angle, 90)
    near(turnPlacement(before, start, { x: before.x, y: before.y - 10 }, { x: before.x + 9, y: before.y - 1 }, 15).rotation % 15, 0)
  }
})

test('clothing has the same terms, there and back', () => {
  const layer = { ...createApparelLayer({ logo: 'a', area: 'back' }), xMm: 12, yMm: -30, rotation: 25 }
  assert.deepEqual(Object.fromEntries(Object.entries(apparelLayerFrom(apparelPlacementOf(layer))).map(([key, value]) => [key, Math.round(value * 1000) / 1000])), { xMm: 12, yMm: -30, widthMm: layer.widthMm, rotation: 25 })
  const project = createApparelProject({ logo: 'a' })
  const frames = apparelFrames(project)
  // The wearer's left is on the right of the drawing, 102 mm out and 230 mm down on a medium.
  near(frames['left-chest'].origin[0], 0.102)
  near(frames['left-chest'].origin[1], 0.62516 - 0.23)
  near(frames['left-chest'].width, 0.11)
  assert.deepEqual(frames.back.uAxis, [-1, 0, 0])
  assert.ok(apparelFrames({ ...project, size: 'XXL' })['left-chest'].origin[1] > frames['left-chest'].origin[1])
  const moved = fitApparelLayer({ ...layer, ...apparelLayerFrom({ ...apparelPlacementOf(layer), u: 5 }) }, project.product)
  assert.ok(moved.xMm < 140, 'kept inside its area')
})

test('the window fits, zooms around a point and stops', () => {
  const stage = { width: 900, height: 600 }
  const fit = fitWindow(left, stage)
  near(fit.width / fit.height, 1.5)
  near(fit.x + fit.width / 2, left.x + left.width / 2)
  near(left.width / fit.width, 0.86)
  assert.ok(left.height / fit.height <= 0.8)
  assert.ok(drawnSize(left, stage) < 0.86 && drawnSize(left, stage) > 0.84)
  const at = { x: 300, y: 400 }
  const closer = zoomWindow(fit, fit, 2, at)
  near(closer.width, fit.width / 2)
  near((at.x - closer.x) / closer.width, (at.x - fit.x) / fit.width)
  near(zoomWindow(fit, fit, 1e6).width, fit.width / 60)
  near(zoomWindow(fit, fit, 1e-6).width, fit.width * 4)
})

test('a camera opens the side it sees most of', () => {
  assert.equal(sideSeen({ azimuth: -35, elevation: 15 }), 'left')
  assert.equal(sideSeen({ azimuth: 180, elevation: 0 }), 'right')
  assert.equal(sideSeen({ azimuth: -90, elevation: 0 }), 'front')
  assert.equal(sideSeen({ azimuth: 90, elevation: 0 }), 'rear')
  assert.equal(sideSeen({ azimuth: 10, elevation: 89 }), 'top')
  assert.equal(sideSeen(null), 'left')
})

test('a swing starts and ends on its cameras, turns the short way and changes size evenly', () => {
  const from = { x: 0, y: 1, z: 0, azimuth: 170, elevation: 10, distance: 8, fov: 33, hitch: 40, projection: 'perspective' }
  const to = { x: 1, y: 1, z: 0, azimuth: -170, elevation: 0, distance: 30, fov: 10, hitch: 0 }
  const pose = swingPose(from, to)
  for (const key of ['x', 'elevation', 'distance', 'fov', 'hitch']) { near(pose(0)[key], from[key]); near(pose(1)[key], to[key]) }
  near(pose(0.5).azimuth, 180)
  assert.equal(pose(0.5).projection, 'perspective')
  const size = ({ distance, fov }) => 1 / (distance * Math.tan(fov * Math.PI / 360))
  near(size(pose(0.5)), (size(from) + size(to)) / 2)
})

test('a swing covers before it is done, and can be cut short once', async () => {
  const frames = []
  globalThis.requestAnimationFrame = (run) => setTimeout(() => run(performance.now()), 1)
  try {
    const { over } = playSwing({ duration: 5, move: (t) => frames.push(t), cover: async () => frames.push('cover'), done: () => frames.push('done') })
    await over
    assert.equal(frames[0], 0)
    assert.deepEqual(frames.slice(-3), [1, 'cover', 'done'])
    let done = 0
    const cut = playSwing({ duration: 1000, move () {}, done: () => done++ })
    cut.end()
    cut.end()
    await cut.over
    assert.equal(done, 1)
  } finally { delete globalThis.requestAnimationFrame }
})

test('pulling an edge moves that edge only, also on turned artwork and on the other side', () => {
  for (const [side, area] of [[left, door], [right, otherDoor]]) for (const rotation of [0, 30]) {
    const placement = { u: 0.1, v: -0.05, width: 0.6, rotation }
    const before = markBox(side, area, placement, 3)
    const turn = before.angle * Math.PI / 180
    // The middle of the left edge, which has to stay where it is.
    const fixed = (box) => [box.x - Math.cos(turn) * box.width / 2, box.y - Math.sin(turn) * box.width / 2]
    const to = { x: before.x + Math.cos(turn) * before.width, y: before.y + Math.sin(turn) * before.width }
    const next = stretchPlacement(side, area, placement, 3, [1, 0], to)
    const after = markBox(side, area, next.placement, next.aspect)
    near(after.width, before.width * 1.5)
    near(after.height, before.height)
    fixed(after).forEach((value, i) => near(value, fixed(before)[i]))
  }
  const far = stretchPlacement(left, door, { u: 0, v: 0, width: 0.6, rotation: 0 }, 3, [1, 0], { x: 1e4, y: 0 })
  near(far.placement.u + far.placement.width / 2, door.width / 2)
  near(far.placement.width / far.aspect, 0.2)
  const { aspect, placement } = stretchPlacement(left, door, { u: 0, v: 0, width: 0.6, rotation: 0 }, 3, [1, 0], { x: -1e4, y: 0 })
  assert.ok(placement.width > 0 && aspect >= 0.1, 'it cannot be pulled inside out')
})

test('a drawing starts on the biggest panel under the pointer', () => {
  const grounds = [{ id: 'door', side: left, area: door }, { id: 'side', side: left, area: { ...door, width: 4, height: 1 } }]
  const middle = areaBox(left, door)
  near(pointOnArea(left, door, middle).u, 0)
  near(pointOnArea(left, door, { x: middle.x + 30, y: middle.y - 30 }).v, 0.1)
  assert.equal(groundAt(grounds, middle).id, 'side')
  assert.equal(groundAt([grounds[0]], { x: middle.x + 400, y: middle.y }), null)
})

test('a drag draws a box, a line or words on the panel and stays on it', () => {
  const from = { u: -0.3, v: 0.1 }
  const box = drawnPlacement(door, from, { u: 0.1, v: -0.1 })
  near(box.placement.width, 0.4); near(box.placement.u, -0.1); near(box.placement.v, 0); near(box.aspect, 2)
  const even = drawnPlacement(door, from, { u: 0.1, v: 0 }, { square: true })
  near(even.aspect, 1)
  assert.ok(even.placement.v - even.placement.width / 2 >= -door.height / 2 - 1e-9, 'an even box stops at the edge of the panel')
  const line = drawnPlacement(door, from, { u: 0.1, v: 0.5 - 0.25 }, { as: 'line', aspect: 40, square: true })
  near(line.placement.rotation % 15, 0)
  near(line.placement.u - Math.cos(line.placement.rotation * Math.PI / 180) * line.placement.width / 2, from.u)
  near(drawnPlacement(door, from, { u: 0.1, v: -0.1 }, { as: 'words', aspect: 8 }).aspect, 8)
  assert.ok(drawnPlacement(door, from, { u: 99, v: -99 }).placement.width <= door.width)
  const tap = drawnPlacement(door, from, from, { tapped: true })
  assert.ok(tap.placement.width > 0.1 && tap.placement.u === from.u)
})
