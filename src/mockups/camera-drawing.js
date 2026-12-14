// A single flat illustration of the live camera. No orbit, fit-to-bounds,
// canvas screenshot, background or edit handles are involved in this pass.
import * as THREE from 'three'
import { rasterizeModelScene } from './model-preview.js'
import { materialContours, drawingPalette, roleFor } from './vehicle-drawing.js'
import { projectedArtwork, uvProjection } from './camera-artwork.js'

const escape = (value) =>
  String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const ink = '#24292c'
const layerId = (value) => String(value).replace(/[^A-Za-z0-9_-]/g, '-')
const faceName = (x, y, z) => {
  if (Math.abs(z) >= Math.max(Math.abs(x), Math.abs(y))) return z > 0 ? 'left' : 'right'
  if (Math.abs(y) > Math.abs(x)) return y > 0 ? 'roof' : 'base'
  return x > 0 ? 'rear' : 'front'
}

const dimensions = (camera) => {
  const aspect = camera.isPerspectiveCamera ? camera.aspect : (camera.right - camera.left) / (camera.top - camera.bottom)
  const width = Math.min(3200, Math.round(Math.sqrt(4600000 * aspect)), Math.round(3200 * aspect))
  return { width, height: Math.round(width / aspect) }
}

const maskFor = (width, height) => {
  const rows = new Map()
  let left = width,
    top = height,
    right = -1,
    bottom = -1
  return {
    mark(x, y) {
      let row = rows.get(y)
      if (!row) {
        row = new Uint8Array(width)
        rows.set(y, row)
      }
      row[x] = 1
      if (x < left) left = x
      if (x > right) right = x
      if (y < top) top = y
      if (y > bottom) bottom = y
    },
    crop() {
      if (right < left) return null
      const w = right - left + 1,
        h = bottom - top + 1
      const data = new Uint8Array(w * h * 4)
      for (const [y, row] of rows) for (let x = left, i = (y - top) * w * 4; x <= right; x++, i += 4) data[i] = row[x]
      const path = materialContours({ data, width: w, height: h, xOffset: left, yOffset: top, smooth: true }).get(1)
      return path ? { path, left, top, w, h } : null
    }
  }
}

const vertex = (p, map) => {
  const u = p[4] * map.repeat.x + map.offset.x
  const v = p[5] * map.repeat.y + map.offset.y
  return [p[0], p[1], p[2], p[3], u, map.flipY ? 1 - v : v]
}

// Project raster or unsupported SVG artwork on its actual triangles. Embed
// only the small transparent decal crop and keep the vehicle vector editable.
const embeddedTexture = (layer, camera, size, depthBuffer, { left, top, w, h }) => {
  const group = new THREE.Group()
  for (const item of layer.meshes) {
    const material = new THREE.MeshBasicMaterial({ map: item.material.map, transparent: true, depthWrite: false })
    const copy = new THREE.Mesh(item.geometry, material)
    copy.matrixAutoUpdate = false
    copy.matrix.copy(item.matrixWorld)
    group.add(copy)
  }
  const { data } = rasterizeModelScene(group, camera, { ...size, depthBuffer, clearColor: null })
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.putImageData(new ImageData(data, size.width, size.height), -left, -top)
  for (const child of group.children) child.material.dispose()
  return `<image x="${left}" y="${top}" width="${w}" height="${h}" href="${canvas.toDataURL()}"/>`
}

export const cameraDrawing = ({ root, camera, info, brand, artwork = [], size = dimensions(camera) }) => {
  const { width, height } = size
  const depthBuffer = new Float32Array(width * height).fill(Infinity)
  const model = new THREE.Group()
  const paint = new Map()
  let bodyInk
  root.traverseVisible(node => {
    if(node.material?.name===info.paint && !node.userData.paintRole)bodyInk='#'+node.material.color.getHexString()
  })
  const palette = drawingPalette(info,bodyInk??'#56595b')
  const overlays = new Map()
  const inks = new Map()
  const add = (item, mark) => {
    if (!item.isMesh) return
    const mesh = new THREE.Mesh(item.geometry, item.material)
    mesh.name = item.name
    mesh.matrixAutoUpdate = false
    mesh.matrix.copy(item.matrixWorld)
    mesh.userData.paintRole = item.userData.paintRole
    if (mark) {
      overlays.set(mesh, mark)
      mesh.renderOrder = mark.order + 1
    } else mesh.renderOrder = 0
    model.add(mesh)
  }
  root.updateWorldMatrix(true, true)
  root.traverseVisible((item) => add(item))
  const marks = artwork.map((layer, order) => {
    const mark = { ...layer, order, mask: maskFor(width, height), triangles: [] }
    for (const mesh of layer.meshes) {
      mesh.updateWorldMatrix(true, false)
      if (mesh.visible) add(mesh, mark)
    }
    return mark
  })
  const materialId = (role, fill) => {
    if (!inks.has(role)) {
      const code = inks.size + 1
      inks.set(role, code)
      paint.set(code, { name: role, fill })
    }
    return inks.get(role)
  }
  const surfacePass = (mesh, material, p, q, r) => {
    const mark = overlays.get(mesh)
    if (mark) {
      const map = material.map
      mark.triangles.push([vertex(p, map), vertex(q, map), vertex(r, map)])
      return mark.mask.mark
    }
    const name = material.name.toLowerCase()
    let role = roleFor(material, info, mesh)
    if (name === 'chassis') role = 'tyres'
    if (name === 'amber') role = 'amber'
    if (role !== 'paint' && role !== 'canopy' && role !== 'cargo') return materialId(role, palette[role])
    const fill = '#' + material.color.getHexString()
    const prefix = (mesh.userData.paintRole || role) + '-'
    const face = (point) => faceName(point[6], point[7], point[8])
    const startFace = face(p)
    if (startFace === face(q) && startFace === face(r)) return materialId(prefix + startFace, fill)
    // Split curved painted surfaces where the interpolated normal changes
    // direction. A per-triangle split leaves a sawtooth on sloping hoods.
    return (x, y, i, j, k) => {
      const plane = faceName(i * p[6] + j * q[6] + k * r[6], i * p[7] + j * q[7] + k * r[7], i * p[8] + j * q[8] + k * r[8])
      return materialId(prefix + plane, fill)
    }
  }
  const frame = rasterizeModelScene(model, camera, { ...size, clearColor: null, depthBuffer, surfacePass })
  const paths = materialContours({ ...frame, smooth: true, silhouette: info.fidelity === 'reference' })
  const border = paths.get(0)
  paths.delete(0)
  if (!paths.size) throw new Error('The vehicle is outside the frame. Move it into view and try again.')
  const groups = []
  for (const [code, d] of paths) {
    const { name, fill } = paint.get(code)
    const outline = name==='panel'&&info.fidelity==='reference'?' stroke="#fffef6" stroke-width="'+Math.max(width,height)/590+'"':''
    groups.push(`<path id="vehicle-${name}"${outline} fill="${fill}" d="${d}"/>`)
  }
  if (border) groups.push(`<path id="vehicle-outline" fill="none" stroke="#191c20" stroke-width="${Math.max(width, height) / 500}" d="${border}"/>`)
  const drawings = []
  for (const mark of marks) {
    const crop = mark.mask.crop()
    if (!crop) continue
    const id = 'art-' + layerId(mark.id)
    const project = uvProjection(mark.triangles, width, height)
    const paths = projectedArtwork(mark.url, project) ?? embeddedTexture(mark, camera, size, depthBuffer, crop)
    if (paths)
      drawings.push(
        `<clipPath id="${id}-visible"><path clip-rule="evenodd" d="${crop.path}"/></clipPath><g id="${id}" clip-path="url(#${id}-visible)"><title>${escape(mark.label)}</title>${paths}</g>`
      )
  }
  const credit = info.creditRequired
    ? `<g id="model-credit" stroke="white" stroke-width=".2em" paint-order="stroke" font-family="Arial,sans-serif" fill="${ink}" font-size="${Math.min(width / 114, height / 46)}" transform="translate(0 ${height})"><text x="1em" y="-2.6em">${escape(info.title)} by ${escape(info.creator)} · ${escape(info.licence)} · Adapted drawing</text><text x="1em" y="-1.5em">${escape(info.source)}</text><text x="1em" y="-.4em">${escape(info.licenceUrl)}</text></g>`
    : ''
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
<title>${escape(brand)} · ${escape(info.label)} · Current view</title>
<desc>Camera projection for illustration. Verify dimensions before production. ${escape(info.source)}</desc>
<g id="vehicle" stroke="${ink}" stroke-width="${Math.max(width, height) / 1400}" stroke-linejoin="round" fill-rule="evenodd">${groups.join('')}</g>
<g id="markings">${drawings.join('')}</g>${credit}</svg>`
  return { value: 'camera', label: 'Current view', svg }
}
