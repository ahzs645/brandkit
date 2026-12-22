// The print panels of a vehicle: how a side is cut to the film, what the pieces measure with their
// bleed and overlap, and the sheet that lists them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Resvg } from '@resvg/resvg-js'
import { nestFilm } from '../src/mockups/film-nest.js'
import { checkPrint, filmLayout, fittedPlan, printDefaults, printPanels, printPanelSheet, rollLength, strips } from '../src/mockups/print-panels.js'

const near = (a, b, tolerance = 1e-6) => assert.ok(Math.abs(a - b) <= tolerance, `${a} is not ${b}`)
const view = (name, wrap = null) => ({ name, x: 64, y: 202, width: 1820, height: 720, density: 300, u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], centre: [0, 0.9], wrap })
const door = { label: 'Left doors', origin: [-0.5, 1.1, 0.9], uAxis: [1, 0, 0], vAxis: [0, 1, 0], normal: [0, 0, 1], width: 1.6, height: 0.5 }
const layer = { id: 'one', name: 'Logo <&>', area: 'left', visible: true, aspect: 4, placement: { u: 0, v: 0, width: 0.8, rotation: 20 }, artwork: { kind: 'logo' } }

test('strips are even, fit the film, lap over one another and cover all of the width', () => {
  assert.deepEqual(strips(1.2, 1.37, 0.025), [{ from: 0, width: 1.2 }])
  for (const total of [1.38, 2.7, 5.85, 12]) {
    const cut = strips(total, 1.37, 0.025)
    assert.ok(cut.every(({ width }) => width <= 1.37 + 1e-9), `${total} fits`)
    cut.slice(1).forEach((strip, i) => near(cut[i].from + cut[i].width - strip.from, 0.025))
    near(cut.at(-1).from + cut.at(-1).width, total)
    if (cut.length > 1) assert.ok((cut.length - 1) * 1.37 - (cut.length - 2) * 0.025 < total, `${total} takes no more strips than it has to`)
  }
})

test('a wrap is cut into strips with bleed, and a mark goes on whole, whichever way round it fits', () => {
  // 5.1 by 1.5 m of the left side is wrapped.
  const plan = printPanels({ views: [view('left', { x: 100, y: 80, width: 5.1 * 300, height: 1.5 * 300 })], layers: [layer], areas: { left: door }, settings: printDefaults() })
  const wrap = plan.panels.filter(({ kind }) => kind === 'wrap')
  assert.equal(wrap.length, 4)
  near(wrap[0].height, 1.65)
  near(wrap.reduce((sum, { width }) => sum + width, 0) - 3 * 0.025, 5.1 + 0.15)
  assert.deepEqual(wrap.map(({ part, parts }) => `${part}/${parts}`), ['1/4', '2/4', '3/4', '4/4'])
  // On the drawing the strips run from one end of the wrapped side to the other, without the bleed.
  near(wrap[0].box.x, 100)
  near(wrap.at(-1).box.x + wrap.at(-1).box.width, 100 + 5.1 * 300)
  const mark = plan.panels.at(-1)
  assert.equal(mark.number, 5)
  near(mark.width, 0.82); near(mark.height, 0.22); near(mark.box.angle, -20)
  near(plan.artwork, 5.1 * 1.5 + 0.8 * 0.2)
  assert.ok(plan.film >= plan.panels.reduce((sum, { width, height }) => sum + width * height, 0), 'the film covers every panel')
  // A long low banner fits along the roll in one piece.
  assert.equal(printPanels({ views: [], layers: [{ ...layer, aspect: 8, placement: { ...layer.placement, width: 6 } }], areas: { left: door }, settings: {} }).panels.length, 1)
})

test('hidden, unplaced and empty artwork is not printed', () => {
  const layers = [{ ...layer, visible: false }, { ...layer, unplaced: true }, { ...layer, artwork: { kind: 'none' } }, { ...layer, area: 'gone' }]
  assert.deepEqual(printPanels({ views: [view('left')], layers, areas: { left: door }, settings: {} }).panels, [])
})

test('small pieces share a length of film', () => {
  near(rollLength([{ width: 0.6, height: 0.3 }, { width: 0.6, height: 0.3 }], 1.37), 0.6)
  near(rollLength([{ width: 1.3, height: 1.65 }, { width: 1.3, height: 1.65 }], 1.37), 3.3)
})

test('settings are held to what a print shop could use', () => {
  assert.deepEqual(checkPrint({}), printDefaults())
  assert.deepEqual(checkPrint({ roll: '', overlap: 'x', bleed: -5, edge: 9999 }), { roll: 1370, overlap: 25, bleed: 0, edge: 100, gap: 6, sets: 1 })
  assert.equal(checkPrint({ sets: 2.6 }).sets, 3)
  const narrow = printPanels({ views: [view('left', { x: 0, y: 0, width: 900, height: 450 })], layers: [], areas: {}, settings: { roll: 300, overlap: 150 } })
  assert.ok(narrow.panels.length > 1 && narrow.panels.length < 40)
})

test('the sheet numbers every panel, keeps names as text and draws', () => {
  const views = [view('left', { x: 100.25, y: 80.75, width: 1530, height: 450 })]
  const plan = printPanels({ views, layers: [layer], areas: { left: door }, settings: {} })
  const options = [{ value: 'left', views, svg: '<svg xmlns="http://www.w3.org/2000/svg" width="1820" height="720" viewBox="0 0 1820 720"><rect width="1820" height="720" fill="#eeeeee"/></svg>' }]
  const svg = printPanelSheet({ brand: 'A & B', model: 'Van', configuration: '', options, plan })
  assert.match(svg, /A &amp; B/)
  assert.match(svg, /Logo &lt;&amp;&gt;/)
  assert.match(svg, /ESTIMATE/)
  for (const label of ['Checked by', 'Approved by', 'Date']) assert.ok(svg.includes(label))
  assert.equal((svg.match(/<circle /g) ?? []).length, plan.panels.length)
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/)
  // The number of a strip is inside it.
  const [, cx, cy] = /<circle cx="([\d.]+)" cy="([\d.]+)"/.exec(svg)
  const { box } = plan.panels[0]
  assert.ok(cx > box.x && cx < box.x + box.width && cy > box.y && cy < box.y + box.height, `${cx}, ${cy}`)
  assert.equal(new Resvg(svg).render().width, 1800)
})

test('the film layout is in real millimetres, with cut lines and numbers apart from the artwork', async () => {
  const plan = printPanels({ views: [view('left', { x: 100, y: 80, width: 1.2 * 300, height: 0.6 * 300 })], layers: [layer], areas: { left: door }, settings: { sets: 2 } })
  near(plan.artwork, 2 * (1.2 * 0.6 + 0.8 * 0.2))
  const outlines = plan.panels.map(({ width, height }) => [[0, 0], [width * 1000, 0], [width * 1000, height * 1000], [0, height * 1000]])
  const final = fittedPlan(plan, await nestFilm(outlines.map((outline) => ({ outline })), { width: 1370, gap: 6, sets: 2 }))
  assert.ok(final.length < plan.length && final.length > 0)
  near(final.film, final.length * 1.37)
  // One corner of each piece is red, to see which way round it lies.
  const art = plan.panels.map(() => '<rect width="100" height="100" fill="#ff0000"/>')
  const svg = filmLayout({ brand: 'A & B', plan: final, outlines, art })
  const long = Math.ceil(final.length * 1000)
  assert.ok(svg.includes(`width="${long}mm" height="1370mm" viewBox="0 0 ${long} 1370"`))
  for (const id of ['Artwork', 'CutContour', 'Labels']) assert.equal(svg.split(`<g id="${id}"`).length, 2)
  assert.equal((svg.match(/<use /g) ?? []).length, 4)
  assert.equal((svg.match(/<circle /g) ?? []).length, 4)
  assert.doesNotMatch(svg, /NaN|undefined|Infinity/)
  const drawn = new Resvg(svg.replace(/width="\d+mm" height="1370mm"/, `width="${long}" height="1370"`)).render()
  assert.equal(drawn.width, long)
  const at = (x, y) => [...drawn.pixels.subarray((Math.round(y) * drawn.width + Math.round(x)) * 4, (Math.round(y) * drawn.width + Math.round(x)) * 4 + 3)].join()
  for (const { x, y, turn } of final.nested.placed) {
    const [dx, dy] = [[50, 50], [-50, 50], [-50, -50], [50, -50]][turn / 90]
    assert.equal(at(y + dy, 1370 - (x + dx)), '255,0,0', 'the corner is where the layout says')
  }
})
