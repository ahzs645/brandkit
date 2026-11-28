import test from 'node:test'
import assert from 'node:assert/strict'
import { DOMParser } from '@xmldom/xmldom'
import { strFromU8, unzipSync } from 'fflate'
import PptxGenJS from 'pptxgenjs'
import { pptxFile } from '../src/export/office.js'

const CONTENT_TYPES = 'http://schemas.openxmlformats.org/package/2006/content-types'
const DRAWING = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const PRESENTATION = 'http://schemas.openxmlformats.org/presentationml/2006/main'
const xml = (bytes) => new DOMParser().parseFromString(strFromU8(bytes), 'application/xml')
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a8T8AAAAASUVORK5CYII=', 'base64')

test('multi-layout PowerPoint declares packaged parts and preserves layouts, relationships, and native text', async (t) => {
  const labels = ['Cover', 'Project details', 'Next steps']
  const templates = labels.map((label, index) => ({
    id: `layout-${index + 1}`, label, width: 1280, height: 720,
    elements: [
      { type: 'background', fill: '#FFFFFF' },
      { type: 'text', id: `title-${index}`, text: label, x: 80, y: 120, size: 48, colour: '#000000' },
      { type: 'text', id: `body-${index}`, text: `Editable content ${index + 1}`, x: 80, y: 240, size: 28, colour: '#000000' }
    ]
  }))
  const brand = { id: 'test', name: 'Test brand', templates, fonts: { body: { family: 'Arial', weight: 400 } } }
  const document = { id: 'presentation', layouts: templates.map(({ id }) => id) }

  // Observe the real library output to ensure the boundary correction never rewrites
  // slide XML, artwork, layouts, or relationships while repairing the package index.
  let original
  const write = PptxGenJS.prototype.write
  t.mock.method(PptxGenJS.prototype, 'write', async function (...args) {
    original = new Uint8Array(await write.apply(this, args))
    return original
  })
  const parts = unzipSync(await pptxFile({ brand }, document, { png: async () => png }))
  const rawParts = unzipSync(original)
  assert.deepEqual(Object.keys(parts).sort(), Object.keys(rawParts).sort(), 'all original package members remain')
  for (const [path, bytes] of Object.entries(rawParts)) {
    if (path !== '[Content_Types].xml') assert.deepEqual(parts[path], bytes, `${path} remains unchanged`)
  }

  const overrides = [...xml(parts['[Content_Types].xml']).getElementsByTagNameNS(CONTENT_TYPES, 'Override')]
  const declared = new Set(overrides.map((entry) => entry.getAttribute('PartName').replace(/^\//, '')))
  for (const path of declared) assert.ok(parts[path], `${path} is declared and must exist`)
  assert.ok(parts['ppt/slideMasters/slideMaster1.xml'], 'the real slide master remains')
  assert.ok(declared.has('ppt/slideMasters/slideMaster1.xml'), 'the real master remains declared')

  const layouts = Object.keys(parts).filter((path) => /^ppt\/slideLayouts\/slideLayout\d+\.xml$/.test(path))
  const layoutNames = layouts.map((path) => {
    assert.ok(declared.has(path), `${path} remains declared`)
    return xml(parts[path]).getElementsByTagNameNS(PRESENTATION, 'cSld')[0].getAttribute('name')
  })
  for (const label of labels) assert.ok(layoutNames.includes(label), `${label} remains an editable layout`)

  for (let index = 0; index < labels.length; index++) {
    const slide = xml(parts[`ppt/slides/slide${index + 1}.xml`])
    const text = [...slide.getElementsByTagNameNS(DRAWING, 't')].map((node) => node.textContent).join('\n')
    assert.ok(text.includes(labels[index]), 'the slide title remains native text')
    assert.ok(text.includes(`Editable content ${index + 1}`), 'the slide body remains native text')
    assert.ok(slide.getElementsByTagNameNS(PRESENTATION, 'ph').length >= 2, 'title and body keep their placeholders')
  }
})
