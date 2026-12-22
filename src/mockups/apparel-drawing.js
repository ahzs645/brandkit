// The garment as a flat vector drawing: its four sides traced from the model's own mesh, with the
// artwork as vector groups on top at its real size. One drawn pixel is half a millimetre.
// Folds and edges are where one part of the garment lies in front of another. Zips, hems and seams
// are in the cloth's own texture: wherever it is much darker than the cloth around it.
import * as THREE from 'three'
import { createModelTextureReader, rasterizeModelScene } from './model-preview.js'
import { APPAREL_METHODS, APPAREL_PRODUCTS, APPAREL_SIDES, APPAREL_VIEWS, apparelAreaLabel, apparelFrames, apparelLayerStatus, apparelPlacementOf } from './apparel-layout.js'
import { artwork, materialContours } from './vehicle-drawing.js'
import { facesSide, markBox } from './vector-view.js'

const DENSITY = 2000
const PAD = 10
const STEP = 0.006
const escape = (value) => String(value ?? '').replace(/[<>&"]/g, (char) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[char]))
const round = (value) => Number(value.toFixed(2))

/** Lines a shade darker than the cloth; on cloth that is nearly black, a shade lighter. */
const inkOn = (hex) => {
  const parts = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
  const dark = 0.299 * parts[0] + 0.587 * parts[1] + 0.114 * parts[2] < 45
  return '#' + parts.map((part) => Math.round(dark ? part + (255 - part) * 0.42 : part * 0.45).toString(16).padStart(2, '0')).join('')
}

// Pixels much darker than the average of the cloth within a centimetre of them.
const darkLines = (data, width, height) => {
  const across = width + 1
  const sum = new Float64Array(across * (height + 1)), count = new Uint32Array(across * (height + 1))
  for (let y = 0; y < height; y++) for (let x = 0, row = 0, seen = 0; x < width; x++) {
    const p = (y * width + x) * 4
    if (data[p + 3]) { row += data[p]; seen++ }
    const at = (y + 1) * across + x + 1
    sum[at] = sum[at - across] + row
    count[at] = count[at - across] + seen
  }
  const lines = new Uint8Array(width * height * 4)
  const reach = Math.round(DENSITY / 100)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const p = (y * width + x) * 4
    if (!data[p + 3]) continue
    const x0 = Math.max(0, x - reach), x1 = Math.min(width, x + reach + 1), y0 = Math.max(0, y - reach) * across, y1 = Math.min(height, y + reach + 1) * across
    const total = (list) => list[y1 + x1] - list[y0 + x1] - list[y1 + x0] + list[y0 + x0]
    if (data[p] < 0.62 * total(sum) / total(count)) lines[p] = 1
  }
  return lines
}

const trace = (garment, bounds) => {
  const model = new THREE.Group(), fabric = new THREE.Group()
  const cloth = new THREE.MeshBasicMaterial({ color: 1 << 16, side: THREE.DoubleSide })
  garment.updateMatrixWorld(true)
  garment.traverseVisible((mesh) => {
    if (!mesh.isMesh) return
    const copy = new THREE.Mesh(mesh.geometry, cloth)
    copy.matrixAutoUpdate = false
    copy.matrix.copy(mesh.matrixWorld)
    model.add(copy)
    const woven = new THREE.Mesh(mesh.geometry, [mesh.material].flat()[0].clone())
    woven.material.color.set('#ffffff')
    woven.matrixAutoUpdate = false
    woven.matrix.copy(mesh.matrixWorld)
    fabric.add(woven)
  })
  const textureReader = createModelTextureReader()
  const size = bounds.getSize(new THREE.Vector3()), centre = bounds.getCenter(new THREE.Vector3())
  const sides = Object.fromEntries(Object.entries(APPAREL_SIDES).map(([name, face]) => {
    const [u, v, n] = [face.u, face.v, face.n].map((axis) => new THREE.Vector3(...axis))
    const width = Math.ceil(Math.abs(size.dot(u)) * DENSITY) + PAD * 2, height = Math.ceil(size.y * DENSITY) + PAD * 2
    const near = 0.1, far = 4
    const camera = new THREE.OrthographicCamera(-width / 2 / DENSITY, width / 2 / DENSITY, height / 2 / DENSITY, -height / 2 / DENSITY, near, far)
    camera.position.copy(centre).addScaledVector(n, 2)
    camera.lookAt(centre)
    const depthBuffer = new Float32Array(width * height).fill(Infinity)
    const { data } = rasterizeModelScene(model, camera, { width, height, clearColor: '#000000', depthBuffer })
    const outline = materialContours({ data, width, height, smooth: true }).get(1) ?? ''
    // Depth runs from -1 to 1 between the camera's near and far planes.
    const step = STEP * 2 / (far - near)
    const folds = new Uint8Array(width * height * 4)
    for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
      const at = y * width + x, here = depthBuffer[at]
      if (here === Infinity) continue
      // Drawn on the part behind, two pixels wide.
      for (const to of [at - 1, at + 1, at - width, at + width]) if (here - depthBuffer[to] > step) { folds[at * 4] = 1; folds[(2 * at - to) * 4] = data[(2 * at - to) * 4] ? 1 : 0 }
    }
    const seams = materialContours({ data: darkLines(rasterizeModelScene(fabric, camera, { width, height, clearColor: null, textureReader }).data, width, height), width, height, smooth: true }).get(1) ?? ''
    return [name, { name, width, height, density: DENSITY, ...face, centre: [centre.dot(u), centre.dot(v)], outline, seams, folds: materialContours({ data: folds, width, height, smooth: true }).get(1) ?? '' }]
  }))
  cloth.dispose()
  for (const { material } of fabric.children) material.dispose()
  return sides
}

// The outlines of each loaded garment at each size it was drawn in.
const traced = new WeakMap()

/** `artworkUrl(layer)` gives a layer's artwork as a data URL. */
export const garmentDrawing = ({ garment, project, artworkUrl, brand = '' }) => {
  if (!traced.has(garment)) traced.set(garment, new Map())
  const known = traced.get(garment)
  if (!known.has(project.size)) known.set(project.size, trace(garment, new THREE.Box3().setFromObject(garment)))
  const layers = project.layers.filter((layer) => layer.visible && layer.logo && apparelLayerStatus(project, layer).placed)
  const areas = apparelFrames(project)
  const line = inkOn(project.colour)
  const views = Object.values(known.get(project.size)).map(({ outline, folds, seams, ...side }) => {
    const marks = []
    const placed = layers.flatMap((layer, index) => {
      if (!areas[layer.area] || !facesSide(side, areas[layer.area])) return []
      const { x, y, width: w, height: h, angle } = markBox(side, areas[layer.area], apparelPlacementOf(layer), layer.aspect)
      const id = `${side.name}-mark-${index + 1}`
      marks.push({ id, layer: layer.id, aspect: layer.aspect })
      const border = 5 * DENSITY / 1000
      const patch = layer.method === 'patch' ? `<rect x="${-border}" y="${-border}" width="${round(w + border * 2)}" height="${round(h + border * 2)}" rx="8" fill="#eeeade" stroke="#a8a38e" stroke-width="1.6" stroke-dasharray="4 3"/>` : ''
      return [`<g id="${id}" transform="translate(${round(x)} ${round(y)}) rotate(${round(angle)}) translate(${round(-w / 2)} ${round(-h / 2)})"><title>${escape(layer.name)} · ${round(layer.widthMm)} mm</title>${patch}${artwork(artworkUrl(layer), id, w, h)}</g>`]
    })
    const content = `<g id="${side.name}"><title>${APPAREL_VIEWS[side.name]}</title><g id="${side.name}-garment" fill-rule="evenodd" stroke-linejoin="round"><path id="${side.name}-cloth" fill="${project.colour}" stroke="#24292c" stroke-width="2.4" d="${outline}"/>${seams ? `<path id="${side.name}-seams" fill="${line}" d="${seams}"/>` : ''}${folds ? `<path id="${side.name}-folds" fill="${line}" d="${folds}"/>` : ''}</g>${placed.length ? `<clipPath id="${side.name}-shape"><path clip-rule="evenodd" d="${outline}"/></clipPath><g id="${side.name}-artwork" clip-path="url(#${side.name}-shape)">${placed.join('')}</g>` : ''}</g>`
    return { ...side, marks, content }
  })
  const { asset, label } = APPAREL_PRODUCTS[project.product]
  const credit = [`${asset.title} by ${asset.author} · ${asset.license}`, asset.source].map((text, index) => `<tspan x="10" dy="${index * 20}">${escape(text)}</tspan>`).join('')
  const svg = (width, height, content) => `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height + 60}" viewBox="0 0 ${width} ${height + 60}"><title>${escape(brand)} · ${escape(label)}</title><desc>Placement reference, two pixels to the millimetre at preview size ${escape(project.size)}. Confirm sizing and decoration with your supplier.</desc>${content}<text x="10" y="${height + 26}" font-family="Arial,sans-serif" font-size="15" fill="#5b666f">${credit}</text></svg>`
  const [front, back, left, right] = views
  const gap = 120, top = 260
  const second = front.width + 60 + gap
  const lower = top + front.height + gap
  const at = ({ content, ...side }, x = 0, y = 0) => ({ ...side, x, y })
  const spots = [at(front, 60, top), at(back, second, top), at(left, 60, lower), at(right, 60 + left.width + gap, lower)]
  const listX = 60 + left.width + gap + right.width + gap
  const list = layers.map((layer, index) => `<text x="${listX}" y="${lower + 60 + index * 72}" font-size="30">${escape(apparelAreaLabel(project.product, layer.area))} · ${round(layer.widthMm)} × ${round(layer.widthMm / layer.aspect)} mm · ${escape(APPAREL_METHODS[layer.method])}</text>`).join('')
  const width = Math.max(second + back.width + 60, listX + (list ? 1100 : 0)), height = Math.max(lower + left.height, lower + 60 + layers.length * 72) + 40
  const sheet = `<rect width="100%" height="100%" fill="white"/><g font-family="Arial,sans-serif" fill="#202c31"><text x="60" y="90" font-size="56" font-weight="bold">${escape(brand)} · ${escape(label)}</text><text x="60" y="144" font-size="30">${escape(project.colour.toUpperCase())} · Preview size ${escape(project.size)} · Artwork placement reference · Confirm dimensions with your supplier before production.</text>
    ${spots.map((spot, index) => `<g transform="translate(${spot.x} ${spot.y})"><text y="-24" font-size="32" font-weight="bold">${APPAREL_VIEWS[spot.name]}</text>${views[index].content}</g>`).join('')}
    ${list ? `<text x="${listX}" y="${lower}" font-size="32" font-weight="bold">Artwork size</text>${list}` : ''}</g>`
  return [
    { value: 'sheet', label: 'All four views', svg: svg(width, height, sheet), views: spots },
    ...views.map((view) => ({ value: view.name, label: APPAREL_VIEWS[view.name], svg: svg(view.width, view.height, view.content), views: [at(view)] }))
  ]
}
