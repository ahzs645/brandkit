// Use the same editable paths as the library reader. This module reads
// only known, packaged illustration groups, never arbitrary user URLs.
import { bookFor, MANUAL_VIEWS, plateFor } from './manual-fleet.js'
import { manualProject } from './manual-project.js'

const cache = new Map()
const pageDocument = async (page) => {
  if (!cache.has(page)) {
    const url = import.meta.env.BASE_URL + 'manuals/bc/' + bookFor(page) + '/' + page + '.svg'
    const response = await fetch(url)
    if (!response.ok) throw new Error('The manual drawing is unavailable.')
    const doc = new DOMParser().parseFromString(await response.text(), 'image/svg+xml')
    if (doc.documentElement.localName !== 'svg') throw new Error('This manual page could not be opened.')
    cache.set(page, doc)
  }
  return cache.get(page)
}
const svg = (box, content, margin = 0) => {
  const w = box.width + margin * 2,
    h = box.height + margin * 2
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round((1600 * w) / Math.max(w, h))}" height="${Math.round((1600 * h) / Math.max(w, h))}" viewBox="${box.x - margin} ${box.y - margin} ${w} ${h}">${content}</svg>`
}

const artwork = (zone, name) => {
  // getBBox omits the containing group's perspective transform. The resulting
  // upright decal is suitable for reprojection on either side of the 3D mesh.
  const box = zone.getBBox()
  const shape = svg(box, zone.innerHTML)
  const number = zone.querySelector('[aria-label]')?.getAttribute('aria-label')
  const label = name.includes('unit') ? 'Unit ' + (number ?? 'number') : name.replaceAll('-', ' ')
  const dataUrl =
    'data:image/svg+xml;base64,' + btoa(Array.from(new TextEncoder().encode(shape), (b) => String.fromCharCode(b)).join(''))
  return { label, upload: { name: name + '.svg', aspect: box.width / box.height, dataUrl } }
}

export const manualIllustration = async (model, id) => {
  const plate = plateFor(model, id)
  const doc = await pageDocument(plate.page)
  const group = doc.querySelector('[data-illustration="' + plate.id + '"]')?.cloneNode(true)
  if (!group) throw new Error('The vehicle is missing from this manual page.')
  if (model === 'tractor') {
    group
      .querySelectorAll('[data-part^="trailer-"],[data-part="cargo-ribs"],[data-zone^="trailer-"]')
      .forEach((el) => el.remove())
  }
  group.removeAttribute('transform')
  // Measure a detached copy of the illustration in its own local coordinates.
  const measure = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  measure.style.cssText = 'position:fixed;width:0;height:0;visibility:hidden;pointer-events:none'
  measure.append(group)
  document.body.append(measure)
  try {
    const bounds = group.getBBox()
    const marks = {}
    for (const zone of group.querySelectorAll('[data-zone]')) {
      const name = zone.getAttribute('data-zone')
      const cargo =
        model === 'v15-trailer' ||
        name.startsWith('boom-') ||
        plate.id.endsWith('-front') ||
        name.startsWith('rear-') ||
        name.startsWith('tailgate') ||
        name.startsWith('box') ||
        name.startsWith('trailer') ||
        (name.startsWith('side-') && model !== 'v17-compressor') ||
        name.startsWith('left-door') ||
        name.startsWith('right-door') ||
        plate.id.endsWith('-rear')
      const key = (cargo ? 'body' : 'door') + (name.includes('unit') ? 'Unit' : 'Logo')
      marks[key] ??= artwork(zone, name)
    }
    const content = `<title>${plate.page} · ${plate.title}</title><desc>Province of British Columbia · Visual Identity Program. Reconstructed manual artwork.</desc>${group.outerHTML}`
    return { svg: svg(bounds, content, Math.max(bounds.width, bounds.height) * 0.025), marks }
  } finally {
    measure.remove()
  }
}

export const originalProject = async (model, logos, id) => {
  const selected = plateFor(model, id)
  // An elevation may show only the back. Read the other drawings in the
  // same set to fill in marks on the hidden doors without mirroring text.
  const marks = {}
  const seen = new Set()
  for (const view of [selected, ...MANUAL_VIEWS[model].filter((v) => v.page === selected.page), ...MANUAL_VIEWS[model]]) {
    if (seen.has(view.id)) continue
    seen.add(view.id)
    const illustration = await manualIllustration(model, view.id)
    for (const [key, mark] of Object.entries(illustration.marks)) marks[key] ??= mark
    if (
      Object.keys(marks).length === 4 ||
      model === 'tractor' ||
      (model === 'v15-trailer' && marks.bodyUnit && marks.bodyLogo) ||
      (model === 'v15-flatbed' && marks.doorLogo && marks.doorUnit && marks.bodyUnit)
    )
      break
  }
  if (model === 'g17-pickup' && selected.page.startsWith('V')) {
    // Rectify the shared reflective strip pattern from the orthographic
    // V09 drawing. G17 deliberately omits this optional marking.
    const source = await pageDocument('V09')
    const strips = source.querySelectorAll('[data-illustration="V09-pickup-rear"] [data-part="reflector"]')
    if (strips.length) {
      const sheet = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
      sheet.style.cssText = 'position:fixed;width:0;height:0;visibility:hidden;pointer-events:none'
      const group = document.createElementNS(sheet.namespaceURI, 'g')
      for (const strip of strips) {
        const copy = strip.cloneNode(true)
        copy.removeAttribute('stroke')
        group.append(copy)
      }
      sheet.append(group)
      document.body.append(sheet)
      try {
        marks.reflectors = artwork(group, 'tailgate-reflectors')
      } finally {
        sheet.remove()
      }
    }
  }
  return manualProject(model, logos, selected.id, marks)
}
