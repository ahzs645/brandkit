// The HTML email signature: its logo goes in as a vector (SVG) by default, or as a PNG on request.

import test from 'node:test'
import assert from 'node:assert/strict'
import { officeFile, signatureHtml } from '../src/export/office.js'

const template = {
  id: 'email-signature', label: 'Email signature', width: 520, height: 150,
  elements: [
    { type: 'background', fill: '#FFFFFF' },
    { type: 'rect', x: 20, y: 20, width: 110, height: 110, fill: '#1F4E46' },
    { type: 'line', x1: 160, y1: 20, x2: 160, y2: 130, stroke: '#CCCCCC' },
    { type: 'text', id: 'name', text: 'Ada Lovelace', x: 180, y: 50, size: 14, colour: '#1F4E46' },
    { type: 'text', id: 'email', text: 'ada@example.com', x: 180, y: 80, size: 11, colour: '#222222' }
  ]
}
const brand = { id: 'test', name: 'Test brand', templates: [template], fonts: { body: { family: 'Arial', weight: 400 } } }
const document = { id: 'email-signature', label: 'Email signature', format: 'html', template: 'email-signature' }
const pixel = new Uint8Array(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8T8AAAAASUVORK5CYII=', 'base64'))
const imageSrc = (html) => /<img src="([^"]+)"/.exec(html)[1]

test('an email signature embeds its logo as a vector SVG by default, without drawing a PNG', async () => {
  let drawn = 0
  const signature = await signatureHtml({ brand }, document, { png: async () => { drawn += 1; return pixel } })
  assert.equal(drawn, 0)
  assert.equal(signature.image, 'svg')
  assert.equal(signature.png, undefined)
  const src = imageSrc(signature.html)
  assert.match(src, /^data:image\/svg\+xml;base64,/)
  const svg = Buffer.from(src.split(',')[1], 'base64').toString('utf8')
  assert.equal(svg, signature.svg)
  assert.match(svg, /^(<\?xml[^>]*>\s*)?<svg\b/)
  const opening = /<svg\b[^>]*>/.exec(svg)[0]
  assert.match(opening, /\bwidth="152"/, 'the SVG is sized in mail pixels, as the img is')
  assert.match(opening, /\bheight="150"/)
  assert.match(signature.html, /width="152" height="150"/)
  assert.match(signature.html, /href="mailto:ada@example.com"/)
  // No text in the drawing, and nothing it would have to fetch.
  assert.doesNotMatch(svg, /<text\b/)
  assert.doesNotMatch(svg, /\b(?:href|xlink:href)\s*=\s*["'](?!data:|#)/)
})

test('an email signature can embed a PNG instead, by option or by the document', async () => {
  const widths = []
  const png = async (svg, width) => { widths.push(width); return pixel }
  const asked = await signatureHtml({ brand }, document, { png, image: 'png' })
  assert.equal(asked.image, 'png')
  assert.deepEqual(asked.png, pixel)
  assert.match(imageSrc(asked.html), /^data:image\/png;base64,/)
  assert.deepEqual(widths, [304], 'the PNG is drawn at twice its size')
  const byDocument = await signatureHtml({ brand }, { ...document, image: 'png' }, { png })
  assert.equal(byDocument.image, 'png')
  await assert.rejects(signatureHtml({ brand }, document, { image: 'png' }), /needs a PNG renderer/)
  await assert.rejects(signatureHtml({ brand }, document, { image: 'gif' }), /svg or png/)
})

test('the signature file says which mail programs its image suits', async () => {
  const vector = await officeFile({ brand }, document, {})
  assert.equal(vector.image, 'svg')
  assert.match(new TextDecoder().decode(vector.bytes), /vector image \(SVG\)[\s\S]*use the PNG version/)
  const raster = await officeFile({ brand }, document, { png: async () => pixel, image: 'png' })
  assert.equal(raster.image, 'png')
  assert.match(new TextDecoder().decode(raster.bytes), /PNG image at twice its size/)
})
