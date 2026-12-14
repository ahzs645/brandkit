// Compare in panel space so a change in viewpoint cannot force a change
// in the livery. Also check the visibility mask of each exported path.
import { Resvg } from '@resvg/resvg-js'
import assert from 'node:assert/strict'
import { DOMParser, XMLSerializer } from '@xmldom/xmldom'
import { areasFor } from '../../src/mockups/vehicle-layout.js'

export function checkPickupPanels(svg, project) {
  const doc = new DOMParser().parseFromString(svg, 'image/svg+xml')
  const xml = new XMLSerializer()
  const viewBox = doc.documentElement.getAttribute('viewBox')
  const node = (id) => {
    const element = doc.getElementById(id)
    assert.ok(element, 'Missing ' + id)
    return xml.serializeToString(element)
  }
  const visible = (...ids) => {
    const content = ids.map(node).join('')
    const { width, height, pixels } = new Resvg(
      `<svg xmlns="http://www.w3.org/2000/svg" width="1440" viewBox="${viewBox}">${content}</svg>`
    ).render()
    let top = height,
      bottom = -1
    for (let i = 3; i < pixels.length; i += 4) {
      if (pixels[i] < 127) continue
      const y = Math.floor((i >> 2) / width)
      top = Math.min(y, top)
      bottom = Math.max(y, bottom)
    }
    assert.ok(bottom > top, 'No visible paths for ' + ids.join(', '))
    return (bottom + top) / 2
  }
  const mark = (layer) => {
    const id = 'art-layer-' + layer.id
    return visible(id + '-visible', id)
  }
  const layers = (area) => project.layers.filter((layer) => layer.area === area)
  if (project.camera.view !== 'rear') {
    mark(layers('left')[0])
    mark(layers('left-unit')[0])
  }
  if (project.camera.view === 'side') return
  const rear = areasFor(project.model).rear
  const pair = layers('rear')
  assert.equal(pair.length, 2)
  for (const [index, { placement, aspect }] of pair.entries()) {
    const { u, v, width } = placement
    assert.equal(Math.sign(u), index === 0 ? -1 : 1)
    assert.ok(Math.abs((rear.width - width) / 2 - Math.abs(u) - 0.05 * rear.width) < 0.001)
    assert.equal(v, 0)
    assert.ok(width / aspect < rear.height)
  }
  const [crest, unit] = pair.map(mark)
  if (project.camera.view === 'rear') assert.ok(Math.abs(crest - unit) < 4, 'Tailgate marks do not share a centreline')
  else assert.ok(crest > unit, 'Tailgate marks should follow the receding rail')
  visible('vehicle-well')
  visible('vehicle-plate')
  visible('vehicle-tread')
}
