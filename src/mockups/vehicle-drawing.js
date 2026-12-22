// Shared freight profiles give exact arcs and lines. For other vehicles a
// material-ID depth pass resolves occlusion on the configured mesh.
// The artwork uses its original paths and placement, never a traced render.
import { facesSide, markBox } from './vector-view.js'
import * as THREE from 'three'
import { rasterizeModelScene } from './model-preview.js'
import { freightDrawing, manualPerspective } from './freight-drawing.js'
import { freightSpec } from './freight.js'
import { vehicleModel } from './vehicle-models.js'
import { wrapWindow } from './vehicle-layout.js'

export const number = (v) => Math.round(v * 1000) / 1000
const escape = (str) => String(str).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

// Reduce a pixel boundary to line segments within one sample of the original.
// Split the closed polygon into two open chains at the most distant point.
const simplify = (points, start, end, keep) => {
  const [x, y] = points[start]
  const dx = points[end][0] - x, dy = points[end][1] - y
  const length = dx * dx + dy * dy
  let max = 1.12, split
  for (let i = start + 1; i < end; i++) {
    const u = points[i][0] - x, v = points[i][1] - y
    const t = length ? Math.max(0, Math.min(1, (dx * u + dy * v) / length)) : 0
    const d = (u - t * dx) ** 2 + (v - t * dy) ** 2
    if (d > max) { max = d; split = i }
  }
  if (split) {
    simplify(points, start, split, keep)
    simplify(points, split, end, keep)
  } else keep.push(points[start])
}

// Soften shallow facets left by sampling curved surfaces. Keep corners,
// straight edges, narrow gaps and all original contour endpoints bounded.
const contourPath = points => {
  const rounded = points.map(([x,y],i) => {
    const [ax,ay] = points[(i+points.length-1)%points.length]
    const [bx,by] = points[(i+1)%points.length]
    const a = Math.hypot(ax-x,ay-y), b = Math.hypot(bx-x,by-y)
    const cos = ((ax-x)*(x-bx)+(ay-y)*(y-by))/(a*b)
    if (!a || !b || cos < .64 || cos > .99999) return [x+','+y, '']
    const r = Math.min(.46 * Math.min(a,b), 12, 2.2 / Math.sqrt(2-2*cos))
    const along = (u,v,len) => number(x+(u-x)*r/len)+','+number(y+(v-y)*r/len)
    return [along(ax,ay,a), 'Q'+x+','+y+' '+along(bx,by,b)]
  })
  return rounded.map(([pt, q], i) => (i ? 'L' : 'M') + pt + q).join('')+'Z'
}

// Remove individual pixel steps on shallow diagonals before fitting paths.
// Preserve sharp corners and the ends of thin strokes.
const smoothContour = (points) => points.map(([x, y], i) => {
  const count = points.length
  const [ax, ay] = points[(i + count - 4) % count]
  const [bx, by] = points[(i + 4) % count]
  const dot = (x - ax) * (bx - x) + (y - ay) * (by - y)
  if (dot <= .52 * Math.hypot(x - ax, y - ay) * Math.hypot(bx - x, by - y)) return [x, y]
  let sx = 0, sy = 0
  for (let j = -3; j <= 3; j++) {
    const [u, v] = points[(i + j + count) % count]
    sx += u
    sy += v
  }
  return [number(sx / 7), number(sy / 7)]
})

// Walk directed edges with the occupied material on the right. Separate
// subpaths plus evenodd preserve the windows, wheel arches and other holes.
export const materialContours = ({ data, width, height, xOffset = 0, yOffset = 0, smooth = false, silhouette = false }) => {
  const stride = width + 1
  const borders = new Map()
  for (let y = 0; y < height; y++) {
    for (let x = 0, p = y * width * 4; x < width; x++, p += 4) {
      const id = data[p]
      if (!id) continue
      const a = y * stride + x
      // In the manual style, record one continuous outside edge across
      // changes of material. Zero is reserved for this extra contour.
      const edge = (from, to, neighbour) => {
        if (silhouette && !neighbour) recordEdge(0, from, to)
        recordEdge(id, from, to)
      }
      const recordEdge = (key, from, to) => {
        if (!borders.has(key)) borders.set(key, new Map())
        const map = borders.get(key)
        if (!map.has(from)) map.set(from, [])
        map.get(from).push(to)
      }
      const up = y && data[p - width * 4]
      const right = x < width - 1 && data[p + 4]
      const down = y < height - 1 && data[p + width * 4]
      const left = x && data[p - 4]
      if (up !== id) edge(a, a + 1, up)
      if (right !== id) edge(a + 1, a + 1 + stride, right)
      if (down !== id) edge(a + 1 + stride, a + stride, down)
      if (left !== id) edge(a + stride, a, left)
    }
  }
  const paths = new Map()
  for (const [id, edges] of borders) {
    let path = ''
    for (const [start, outgoing] of edges) {
      while (outgoing.length) {
        const points = []
        let current = start
        do {
          points.push([current % stride + xOffset, Math.floor(current / stride) + yOffset])
          current = edges.get(current).pop()
        } while (current !== start)
        if (points.length < 10) continue
        const boundary = smooth ? smoothContour(points) : points
        boundary.push(boundary[0])
        const keep = []
        simplify(boundary, 0, boundary.length - 1, keep)
        if (keep.length >= 3) path += contourPath(keep)
      }
    }
    if (path) paths.set(id, path)
  }
  return paths
}

export const palette = {
  paint: '', canopy: '', cargo: '', glass: '#dce5e6', trim: '#354046', panel: '#636d70',
  well: '#fffef6', plate: '#fffef6', tread: '#fffef6',
  tyres: '#24292c', metal: '#b5bfc1', hub: '#eef0ec', lights: '#fff9e8',
  red: '#c13530', amber: '#ecad46', seams: '#485256'
}
// Limited printing inks and the unfilled glass and bumpers in the 1977 plates.
export const drawingPalette = (model,paint) => model.fidelity === 'reference' ? {
  ...palette, glass: '#fffef6', trim: '#272824', panel: '#2e2d28', tyres:'#252723',
  metal: '#fffef6', hub:'#fffef6', red:paint, amber:paint, seams:'#191c20'
} : palette
const roles = Object.keys(palette)
export const roleFor = (material, info, mesh) => {
  const name = material.name.toLowerCase()
  if (info.fidelity === 'reference') {
    if (/^Axle[ _]/.test(mesh.name)) return name==='tyre'||name==='chassis'?'tyres':'panel'
    if (name==='chassis') return 'tyres'
    if (name==='amber') return 'amber'
    if (name==='bed') return 'tyres'
    if (['well','plate','tread'].includes(name)) return name
    // G17 outlines the complete lens and the latch in body ink.
    if (/^Fleetside[ _]corner[ _]lamp/.test(mesh.name) && name==='lamp') return 'red'
    if (/^Inset[ _]gate[ _]handle/.test(mesh.name) && name==='metal') return 'seams'
  }
  if (material.name === info.paint) return mesh.userData.paintRole === 'cargo' ? 'cargo' : mesh.userData.paintRole === 'canopy' ? 'canopy' : 'paint'
  if (name === 'vinyl') return 'tyres'
  if (/edge|seal|trim|black|interior|seat|underbody/.test(name)) return 'trim'
  if (/glass|window/.test(name)) return 'glass'
  if (/rubber|tire|tyre|tread/.test(name)) return 'tyres'
  if (/tail|red|stop|rear_light/.test(name)) return 'red'
  if (/indicator/.test(name)) return 'amber'
  if (/lamp|white|lens|light|led/.test(name)) return 'lights'
  if (/alloy|rim|chrome|mirror/.test(name)) return 'hub'
  if (/steel|disc|metal|silver/.test(name)) return 'metal'
  if (/seam/.test(name)) return 'seams'
  return 'panel'
}

const flatModel = (root, info) => {
  const model = new THREE.Group()
  const inks = roles.map((_, i) => new THREE.MeshBasicMaterial({ color: (i + 1) << 16, side: THREE.DoubleSide }))
  root.updateMatrixWorld(true)
  root.traverseVisible((mesh) => {
    if (!mesh.isMesh) return
    const ink = (material) => inks[roles.indexOf(roleFor(material, info, mesh))]
    const copy = new THREE.Mesh(mesh.geometry, Array.isArray(mesh.material) ? mesh.material.map(ink) : ink(mesh.material))
    copy.userData.doorMirror = mesh.parent?.name === 'Door_mirrors'
    copy.matrixAutoUpdate = false
    copy.matrix.copy(mesh.matrixWorld)
    model.add(copy)
  })
  return { model, dispose: () => inks.forEach((material) => material.dispose()) }
}

// Nested artwork is an SVG document in its own viewport. Restrict inline
// content to drawing elements and local references, and scope IDs per use.
// Images and complex SVGs (e.g. embedded stylesheets) remain isolated images.
const drawingElements = new Set('svg title desc g defs path rect ellipse circle polygon polyline line use symbol text tspan clipPath linearGradient radialGradient stop mask pattern'.split(' '))
export const artwork = (url, prefix, width, height) => {
  const size = `width="${number(width)}" height="${number(height)}"`
  if (!/^data:image\/(?:png|jpeg|webp|svg\+xml)[;,]/i.test(url)) throw new Error('The source artwork is missing.')
  const isolated = () => `<image ${size} href="${escape(url)}"/>`
  if (!url.startsWith('data:image/svg+xml;')) return isolated()
  const svg = new DOMParser().parseFromString(decodeURIComponent(url.slice(url.indexOf(',') + 1)), 'image/svg+xml').documentElement
  if (svg.localName !== 'svg' || !svg.hasAttribute('viewBox')) return isolated()
  for (const node of [svg, ...svg.querySelectorAll('*')]) {
    if (!drawingElements.has(node.localName) || node.namespaceURI !== 'http://www.w3.org/2000/svg') return isolated()
    for (const attr of [...node.attributes]) {
      const key = attr.localName.toLowerCase()
      if (/^on|^base$/.test(key) || /[\\@]|\/\*/.test(attr.value)) return isolated()
      if (key === 'id') attr.value = prefix + '-' + attr.value
      if (key === 'href') {
        if (!attr.value.startsWith('#')) return isolated()
        attr.value = '#' + prefix + '-' + attr.value.slice(1)
      }
      if (/url\s*\(/i.test(attr.value)) {
        const local = /url\(\s*['"]?#([\w.-]+)['"]?\s*\)/gi
        if (/url\s*\(/i.test(attr.value.replace(local, ''))) return isolated()
        attr.value = attr.value.replace(local, `url(#${prefix}-$1)`)
      }
    }
  }
  svg.removeAttribute('x')
  svg.removeAttribute('y')
  svg.setAttribute('width', number(width))
  svg.setAttribute('height', number(height))
  return new XMLSerializer().serializeToString(svg)
}

const vec = (p) => new THREE.Vector3(...p)
const titles = { left: 'Left side', right: 'Right side', front: 'Front', rear: 'Rear', top: 'Above' }

const elevation = ({ name, model, contours, bounds, face, extent, project, areas, layers, wrap, density, split }) => {
  const u = vec(face.u), v = vec(face.v), n = vec(face.n)
  const size = bounds.getSize(new THREE.Vector3()), centre = bounds.getCenter(new THREE.Vector3())
  const width = Math.ceil(Math.abs(size.dot(u)) * density) + 20
  const height = Math.ceil(Math.abs(size.dot(v)) * density) + 20
  const x = (coord) => number(width / 2 + (coord - centre.dot(u)) * density)
  const y = (coord) => number(height / 2 - (coord - centre.dot(v)) * density)
  const analytic = freightDrawing({ project, name, width, height, density })
  const camera = new THREE.OrthographicCamera(-width / 2 / density, width / 2 / density, height / 2 / density, -height / 2 / density, 0.1, 30)
  camera.up.copy(v)
  camera.position.copy(centre).addScaledVector(n, 10)
  camera.lookAt(centre)
  const paths = analytic ? new Map() : contours(name, () => materialContours({
    ...rasterizeModelScene(model(), camera, { width, height, clearColor: '#000000' }),
    silhouette: vehicleModel(project.model).fidelity === 'reference'
  }))
  const pathsByRole = roles.map((role, index) => [role, paths.get(index + 1)]).filter(([, d]) => d)
  const colour = { ...drawingPalette(vehicleModel(project.model),project.paint), paint: project.paint, cargo: project.configuration?.cargoPaint ?? project.paint, canopy: project.configuration?.canopyPaint ?? project.paint }
  const paintPaths = pathsByRole.filter(([role]) => ['paint', 'canopy', 'cargo'].includes(role))
  const body = analytic?.body ?? pathsByRole.map(([role, d]) =>
    `<path id="${name}-${role}" ${role==='panel' && vehicleModel(project.model).fidelity==='reference'?'stroke="#fffef6" ':''}fill="${colour[role]}" d="${d}"/>`).join('')
  const outline = paths.get(0) ? `<path id="${name}-outline" d="${paths.get(0)}" fill="none" stroke="#191c20" stroke-width="${Math.max(width, height) / 500}"/>` : ''
  const side = { name, width, height, density, u: face.u, v: face.v, n: face.n, centre: [centre.dot(u), centre.dot(v)] }
  const marks = []
  const placed = []
  let vinyl = null, vinylArt = ''
  if (wrap && (project.wrap.coverage === 'full' || ['left', 'right'].includes(name))) {
    let [u0, u1] = extent.u
    const [v0, v1] = extent.v
    if (project.wrap.coverage === 'rear') {
      if (name === 'left') u0 = Math.max(u0, split)
      else u1 = Math.min(u1, -split)
    }
    if (u1 > u0 && v1 > v0) {
      const { repeat: [du, dv], offset: [a, b] } = wrapWindow({
        ...project.wrap, artAspect: wrap.aspect, faceAspect: (u1 - u0) / (v1 - v0), mirror: name === 'right' && project.wrap.mirror
      })
      const w = (u1 - u0) * density / du, h = (v1 - v0) * density / dv
      vinyl = { x: Number(x(u0)), y: Number(y(v1)), width: (u1 - u0) * density, height: (v1 - v0) * density }
vinylArt = `<g transform="translate(${number(x(u0) - a * w)} ${number(y(v0) - (1 - b) * h)}) scale(${Math.sign(w)} 1)">${artwork(wrap.url, name + '-vinyl', Math.abs(w), h)}</g>`
      placed.push(`<clipPath id="${name}-coverage"><rect x="${x(u0)}" y="${y(v1)}" width="${number(w * du)}" height="${number(h * dv)}"/></clipPath>
        <g id="${name}-wrap" clip-path="url(#${name}-coverage)">${vinylArt}</g>`)
    }
  }
  for (const [index, layer] of layers.entries()) {
    const area = areas[layer.area]
    if (!area || !facesSide(side, area)) continue
    const metres = layer.placement.width
    const { x: markX, y: markY, width: w, height: h, angle } = markBox(side, area, layer.placement, layer.aspect)
    const id = name + '-mark-' + (index + 1)
    marks.push({ id, layer: layer.id, aspect: layer.aspect })
    placed.push(`<g id="${id}" transform="translate(${number(markX)} ${number(markY)}) rotate(${number(angle)}) translate(${number(-w / 2)} ${number(-h / 2)})"><title>${escape(layer.name)} · ${Math.round(metres * 1000)} mm</title>${artwork(layer.url, id, w, h)}</g>`)
  }
  const mask = analytic?.mask ?? paintPaths.map(([, d]) => `<path clip-rule="evenodd" d="${d}"/>`).join('')
  const art = placed.length ? `<clipPath id="${name}-panels">${mask}</clipPath><g id="${name}-artwork" clip-path="url(#${name}-panels)">${placed.join('')}</g>` : ''
  const content = `<g id="${name}" fill="#000"><title>${titles[name]}</title><g id="${name}-vehicle" fill-rule="evenodd" stroke-linejoin="round" stroke="#242d32" stroke-width="1.45">${body}${outline}</g>${art}${analytic?.detail ?? ''}</g>`
  return { ...side, marks, wrap: vinyl, vinylArt, content }
}

// The outlines traced from each loaded model, for as long as it is loaded.
const traced = new WeakMap()
// Everything visible, whichever of its meshes are drawn: as flatModel() copies it.
const boundsOf = (root) => {
  const bounds = new THREE.Box3()
  root.traverseVisible((mesh) => {
    if (!mesh.isMesh) return
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    bounds.union(new THREE.Box3().copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld))
  })
  return bounds
}

// Each view has the same scale. A single elevation has a clear background
// for use in a manual, and the complete sheet includes the placement key.
export const vehicleDrawing = ({ root, project, info, faces, faceBounds, areas, layers, wrap, split, brand }) => {
  // Tracing the body is the slow part, and only the vehicle's shape changes it: paint and artwork
  // are drawn again around the same contours, so the drawing keeps up with editing.
  const { cargoPaint, canopyPaint, ...shape } = project.configuration ?? {}
  if (!traced.has(root)) traced.set(root, new Map())
  const known = traced.get(root)
  const contours = (name, trace) => {
    const key = JSON.stringify([name, project.model, shape, name === 'rear' && Boolean(project.manualView)])
    if (!known.has(key)) known.set(key, trace())
    return known.get(key)
  }
  let flat = null
  const model = (name) => {
    flat ??= flatModel(root, info)
    for (const mesh of flat.model.children) if (mesh.userData.doorMirror) mesh.visible = !(name === 'rear' && project.manualView)
    flat.model.updateMatrixWorld(true)
    return flat.model
  }
  root.updateMatrixWorld(true)
  const bounds = boundsOf(root)
  const size = bounds.getSize(new THREE.Vector3())
  const density = Math.max(1800 / size.x, 546 / size.z)
  const views = {}
  try {
    for (const name of Object.keys(titles)) views[name] = elevation({
      name, model: () => model(name), contours, bounds, face: faces[name], extent: faceBounds[name], project, areas, layers, wrap, density, split
    })
  } finally { flat?.dispose() }
  const { left, right, rear, front, top } = views
  const width = left.width + rear.width + 240
  const gap = 96
  const row = left.height + gap
  const height = 268 + row * 2 + Math.max(top.height, 78 + layers.length * 48)
  const rightX = left.width + 172
  const place = (view, x, y) => `<g transform="translate(${x} ${y})"><text y="-18" font-weight="bold" font-size="25">${titles[view.name]}</text>${view.content}</g>`
  const legend = layers.map((layer, i) => {
    const label = areas[layer.area].label
    const mm = layer.placement.width * 1000
    return `<text x="${rightX}" y="${214 + row * 2 + i * 48}" font-size="22">${escape(label)} · ${Math.round(mm)} × ${Math.round(mm / layer.aspect)} mm</text>`
  }).join('')
  const sheet = `<rect width="100%" height="100%" fill="white"/><g font-family="Arial,sans-serif" fill="#202c31">
    <text x="64" y="75" font-weight="bold" font-size="42">${escape(brand)} · ${escape(info.label)}</text>
    <text x="64" y="115" font-size="22">Paint ${project.paint.toUpperCase()}${project.configuration?.cargoPaint ? ' · Cargo ' + project.configuration.cargoPaint.toUpperCase() : ''} · Artwork placement reference · Confirm dimensions on the vehicle before production.</text>
    <path d="M64 143H${width - 64}" stroke="#283335" stroke-width="2"/>
    ${place(left, 64, 202)}${place(rear, rightX, 202)}
    ${place(right, 64, 202 + row)}${place(front, rightX, 202 + row)}
    ${place(top, 64, 202 + row * 2)}
    ${legend ? `<text x="${rightX}" y="${184 + row * 2}" font-size="25" font-weight="bold">Artwork size</text>${legend}` : ''}
    </g>`
  const credit = info.creditRequired ? `${info.title} by ${info.creator} · ${info.licence} · Adapted flat drawing` : ''
  const svg = (w, h, content) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h + (credit ? 60 : 0)}" viewBox="0 0 ${w} ${h + (credit ? 60 : 0)}">
    <title>${escape(brand)} · ${escape(info.label)}</title>
    <desc>Placement reference. Verify dimensions before production. ${escape(info.source ?? '')}</desc>
    ${content}${credit ? `<g font-family="Arial" fill="#263e4c" font-size="11"><rect y="${h}" width="100%" height="60" fill="white"/><text x="10" y="${h + 15}">${escape(credit)}</text><text x="10" y="${h + 32}">${escape(info.source)}</text><text x="10" y="${h + 48}">${escape(info.licenceUrl)}</text></g>` : ''}</svg>`
  // `views` says where each side is in the drawing, for editing it on screen.
  const at = ({ content, ...side }, x = 0, y = 0) => ({ ...side, x, y })
  return [
    { value: 'sheet', label: 'All five views', svg: svg(width, height, sheet), views: [
      at(left, 64, 202), at(rear, rightX, 202), at(right, 64, 202 + row), at(front, rightX, 202 + row), at(top, 64, 202 + row * 2)
    ] },
    ...(project.model === 'semi' && !wrap ? [{ value: 'manual', label: 'Trailer in perspective', svg: svg(2220, 1182, manualPerspective({ project, layers, areas, artwork })) }] : []),
    ...(project.model === 'box-truck' ? [{ value: 'manual', label: 'Rear and side', svg: svg(rear.width+right.width+120, right.height+40,
      `<g transform="translate(20 20)">${rear.content}</g><g transform="translate(${100+rear.width} 20)">${right.content}</g>`) }] : []),
    ...Object.values(views).map((view) => ({ value: view.name, label: titles[view.name], svg: svg(view.width, view.height, view.content), views: [at(view)] }))
  ]
}
