// Common millimetre-space modelling tools and deterministic GLB + thumbnail output.
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { rasterizeModelScene, fitModelPerspectiveCamera } from '../src/mockups/model-preview.js'
import { freightColours } from '../src/mockups/freight.js'

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}

const colours = {
  paint: freightColours.cab,
  vinyl: '#222324',
  bed: '#34383b',
  badge: '#193766',
  box: freightColours.cargo,
  tyre: '#232427',
  chassis: '#303234',
  seam: '#1c1c1e',
  glass: '#213440',
  metal: '#a8aaab',
  well: '#777d81',
  tread: '#888d90',
  plate: '#e2e3dd',
  rim: '#d4d5d1',
  red: '#a1221b',
  amber: '#e69922',
  lamp: '#fffce4',
  black: '#101618',
  panel: '#4c5154'
}
export const vec = (...p) => new T.Vector3(...p)
export const bodyShop = (id, paint = colours.paint) => {
  const model = new T.Group()
  model.name = id
  const parts = new Map()
  let section = 'Chassis'
  const add = (name, geo) => {
    if (!geo.attributes.position.array.every(Number.isFinite)) throw new Error('Invalid geometry in ' + section + ' ' + name)
    const key = section + '/' + name
    if (!parts.has(key)) parts.set(key, [])
    geo.deleteAttribute('uv')
    parts.get(key).push(geo.index ? geo.toNonIndexed() : geo)
  }
  // Boxes are defined by their lower, front corner and centre across the road.
  const block = (role, x, y, z, w, h, d, r = 0) => {
    const geo = r ? new RoundedBoxGeometry(w, h, d, 2, r) : new T.BoxGeometry(w, h, d)
    add(role, geo.translate(x + w / 2, y + h / 2, z))
  }
  const rod = (role, a, b, r, segments = 12) => {
    const dir = b.clone().sub(a),
      centre = a.clone().add(b).multiplyScalar(0.5)
    const g = new T.CylinderGeometry(r, r, dir.length(), segments)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), dir.normalize()))
    add(role, g.translate(...centre.toArray()))
  }
  const profile = (role, points, z, depth, rounded = 0, shapeGeometry) => {
    const shape = new T.Shape()
    shape.moveTo(...points[0])
    for (const p of points.slice(1)) p.length === 2 ? shape.lineTo(...p) : shape.quadraticCurveTo(...p)
    const g = new T.ExtrudeGeometry(shape, {
      depth: depth - 2 * rounded,
      bevelEnabled: !!rounded,
      bevelSize: rounded,
      bevelThickness: rounded,
      bevelSegments: 4,
      curveSegments: 14
    })
    g.translate(0, 0, z - depth / 2 + rounded)
    shapeGeometry?.(g)
    add(role, g)
  }
  const finish = () => {
    const sections = new Map()
    for (const [key, geos] of parts) {
      const [sectionName, role] = key.split('/')
      if (!sections.has(sectionName)) {
        const part = new T.Group()
        part.name = sectionName
        sections.set(sectionName, part)
        model.add(part)
      }
      const geometry = mergeVertices(mergeGeometries(geos), 0.00001)
      geometry.scale(0.001, 0.001, 0.001)
      const material = new T.MeshStandardMaterial({
        name: role === 'box' ? 'paint' : role,
        color: role === 'paint' ? paint : colours[role],
        metalness: ['rim', 'metal'].includes(role) ? 0.55 : 0.08,
        roughness: role === 'glass' ? 0.14 : 0.58
      })
      const mesh = new T.Mesh(geometry, material)
      mesh.name = sectionName + ' ' + role
      if (role === 'box') mesh.userData.paintRole = 'cargo'
      sections.get(sectionName).add(mesh)
    }
    return model
  }

  return {
    add,
    block,
    rod,
    profile,
    finish,
    part: (name) => {
      section = name
    }
  }
}
const dest = new URL('../src/mockups/models/', import.meta.url)
export const save = async (id, model, eye = [-5, 2.7, 8]) => {
  const bytes = Buffer.from(await new GLTFExporter().parseAsync(model, { binary: true }))
  writeFileSync(new URL(id + '.glb', dest), bytes)
  const bounds = new T.Box3().setFromObject(model),
    centre = bounds.getCenter(vec())
  console.log(id, createHash('sha256').update(bytes).digest('hex'), bounds.getSize(vec()).toArray())
  const scene = new T.Scene()
  scene.background = new T.Color('#edf0f3')
  scene.add(model)
  for (const pos of [
    [-4, 6, 5],
    [3, 3, -3]
  ]) {
    const light = new T.DirectionalLight('#ffffff', 2.2)
    light.position.set(...pos)
    scene.add(light)
  }
  const camera = new T.PerspectiveCamera(25, 1.6, 0.01, 90)
  camera.position.copy(centre).add(vec(...eye))
  camera.lookAt(centre)
  fitModelPerspectiveCamera(camera, bounds, centre, 0.91)
  const { data } = rasterizeModelScene(scene, camera, { width: 1440, height: 900 })
  execFileSync(
    'convert',
    ['-size', '1440x900', '-depth', '8', 'rgba:-', '-resize', '640x400', '-quality', '94', new URL(id + '.webp', dest).pathname],
    { input: data }
  )
}
