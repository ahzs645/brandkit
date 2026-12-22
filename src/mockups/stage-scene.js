// Draws a setting (stage-settings.js) around the vehicle: a ring of ground that fades into the
// haze, what is painted or laid on it, and a dome with the sky and the horizon. All of it is
// flat-coloured geometry and one drawn picture, so WebGL and the software renderer
// (model-preview.js) show the same place. WebGL adds a grain to the ground and the vehicle's
// real shadow; the software renderer has its soft contact shadow.

import * as THREE from 'three'
import { PLAIN_LIGHT, SETTINGS, STAGE_RADIUS, blend, groundPieces, hazeAt, sequence } from './stage-settings.js'

const SEGMENTS = 64
// The dome's picture runs from just under the horizon to well above any view of the vehicle.
const SKY = { from: -10, to: 70 }
const RINGS = [0, 4, 8, 12, 18, 26, 38, 55, 80, 115, 165, 230, STAGE_RADIUS]

const flat = (options) => new THREE.MeshBasicMaterial({ toneMapped: false, depthWrite: false, fog: false, ...options })

/** Triangles on the ground, coloured at their corners by how far away they are. */
const groundMesh = (order, haze, build) => {
  const positions = [], colours = [], index = [], from = new THREE.Color(), to = new THREE.Color(haze)
  const point = (x, z, colour) => {
    from.set(colour).lerp(to, hazeAt(Math.hypot(x, z)))
    positions.push(x, 0, z)
    colours.push(from.r, from.g, from.b)
    return positions.length / 3 - 1
  }
  build(point, (a, b, c, d) => index.push(a, b, c, a, c, d))
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3))
  geometry.setIndex(index)
  const mesh = new THREE.Mesh(geometry, flat({ vertexColors: true }))
  // Just under the floor that catches the shadow. Nothing here writes depth: the order draws it.
  mesh.position.y = -0.02
  mesh.renderOrder = order
  return mesh
}

const groundRing = ({ floor, haze }) => groundMesh(-9, haze, (point, quad) => {
  const at = RINGS.map((radius) => Array.from({ length: SEGMENTS + 1 }, (_, i) => {
    const angle = i / SEGMENTS * Math.PI * 2
    return point(-Math.cos(angle) * radius, Math.sin(angle) * radius, floor)
  }))
  for (let ring = 1; ring < at.length; ring++) for (let i = 0; i < SEGMENTS; i++) quad(at[ring - 1][i], at[ring][i], at[ring][i + 1], at[ring - 1][i + 1])
})

// Long pieces are cut where the haze changes, so a road fades as the ground beside it does.
const CUTS = [...RINGS.slice(1).map((x) => -x).reverse(), ...RINGS.slice(1)]
const groundDetail = ({ floor, haze, surface }, coarse) => groundMesh(-8, haze, (point, quad) => {
  for (const [x0, x1, z0, z1, colour] of groundPieces(surface, floor, coarse)) {
    const cuts = x1 - x0 > 12 ? [x0, ...CUTS.filter((x) => x > x0 && x < x1), x1] : [x0, x1]
    for (let i = 1; i < cuts.length; i++) quad(point(cuts[i - 1], z0, colour), point(cuts[i - 1], z1, colour), point(cuts[i], z1, colour), point(cuts[i], z0, colour))
  }
})

/** A speckle over the ground near the vehicle, which fades out with distance. WebGL only: the
 *  software renderer has no smaller copies of a texture, and would show it as noise. */
const grain = () => {
  const size = 256, canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const context = canvas.getContext('2d'), image = context.createImageData(size, size), next = sequence(5)
  for (let i = 0; i < image.data.length; i += 4) {
    const value = next()
    image.data[i] = image.data[i + 1] = image.data[i + 2] = value < 0.5 ? 0 : 255
    image.data[i + 3] = Math.abs(value - 0.5) ** 2 * 110
  }
  context.putImageData(image, 0, 0)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 8
  const reach = 40, geometry = new THREE.RingGeometry(0.01, reach, 48, 6).rotateX(-Math.PI / 2)
  const { position, uv } = geometry.attributes, colours = []
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), z = position.getZ(i)
    uv.setXY(i, x / 1.6, z / 1.6)
    colours.push(1, 1, 1, Math.max(0, 1 - Math.hypot(x, z) / reach))
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4))
  const mesh = new THREE.Mesh(geometry, flat({ map, vertexColors: true, transparent: true }))
  mesh.position.y = -0.018
  mesh.renderOrder = -7
  return mesh
}

// --- The horizon -----------------------------------------------------------------------------
// Drawn by degrees: `x(turn)` around the stage, `y(elevation)` above the ground. Waves have whole
// numbers of turns, so the picture meets itself.

const ridge = (pen, colour, base, waves) => {
  const { context, x, y } = pen
  context.fillStyle = colour
  context.beginPath()
  context.moveTo(x(0), y(-SKY.to))
  for (let turn = 0; turn <= 360; turn += 0.5) {
    context.lineTo(x(turn), y(base + waves.reduce((sum, [times, height, phase]) => sum + Math.sin(turn * times * Math.PI / 180 + phase) * height, 0)))
  }
  context.lineTo(x(360), y(-SKY.to))
  context.fill()
}
const block = ({ context, x, y }, colour, turn, wide, from, to) => {
  context.fillStyle = colour
  context.fillRect(x(turn), y(to), x(turn + wide) - x(turn), y(from) - y(to))
}
const clouds = ({ context, x, y }, colour, count) => {
  const next = sequence(23), [r, g, b] = [1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16))
  for (let i = 0; i < count; i++) {
    const turn = 20 + next() * 320, high = 9 + next() * 26, wide = 12 + next() * 16
    for (let puff = 0; puff < 9; puff++) {
      const across = (next() - 0.5) * wide * 1.4, size = wide * (0.22 + next() * 0.3)
      context.save()
      context.translate(x(turn + across), y(high + (next() - 0.35) * 2.2))
      context.scale(1, 0.62)
      const radius = Math.abs(x(size) - x(0))
      const glow = context.createRadialGradient(0, 0, 0, 0, 0, radius)
      glow.addColorStop(0, `rgba(${r},${g},${b},0.3)`)
      glow.addColorStop(1, `rgba(${r},${g},${b},0)`)
      context.fillStyle = glow
      context.fillRect(-radius, -radius, radius * 2, radius * 2)
      context.restore()
    }
  }
}

const HORIZONS = {
  hills (pen) {
    clouds(pen, '#ffffff', 12)
    ridge(pen, '#b4c6d2', 2.7, [[3, 0.9, 0.4], [7, 0.5, 2], [17, 0.14, 1]])
    ridge(pen, '#9db3b6', 1.6, [[4, 0.5, 2.6], [11, 0.3, 0.3], [29, 0.07, 1]])
    ridge(pen, '#8a9f8c', 0.7, [[6, 0.2, 1], [41, 0.09, 0], [97, 0.07, 2], [151, 0.05, 4]])
  },
  dusk (pen) {
    clouds(pen, '#f3c4ae', 7)
    ridge(pen, '#8d8593', 1.9, [[3, 0.6, 1.4], [8, 0.4, 0.2], [19, 0.1, 1]])
    const next = sequence(31)
    for (let turn = 2; turn < 356; turn += 2.5 + next() * 5) {
      const wide = 2.5 + next() * 4.5, high = 0.8 + next() * 1.9
      block(pen, '#6d6a79', turn, wide, -1, high)
      for (let at = turn + 0.5; at < turn + wide - 0.5; at += 0.75) if (next() < 0.35) block(pen, '#f0cf9f', at, 0.28, high - 0.55, high - 0.3)
    }
  },
  depot (pen) {
    ridge(pen, '#bcc6c4', 1.6, [[5, 0.3, 1], [37, 0.12, 0], [89, 0.09, 2]])
    // Long low warehouses with dock doors, and gaps between them.
    for (const [turn, wide, high, wall] of [[8, 62, 6.2, '#c2c8cc'], [84, 40, 4.6, '#b7bfc4'], [138, 70, 5.6, '#c6cac9'], [224, 44, 5, '#bac2c7'], [282, 66, 6.4, '#c4c9cc']]) {
      block(pen, wall, turn, wide, -1, high)
      block(pen, blend(wall, '#5f6b74', 0.35), turn, wide, high - 0.45, high)
      block(pen, blend(wall, '#5f6b74', 0.14), turn, wide, -1, 0.7)
      for (let at = turn + 3; at < turn + wide - 5; at += 7) {
        block(pen, blend(wall, '#4b565e', 0.5), at - 0.25, 4, -1, 3)
        block(pen, blend(wall, '#ffffff', 0.45), at, 3.5, -1, 2.75)
        for (const line of [0.6, 1.3, 2]) block(pen, blend(wall, '#5f6b74', 0.2), at, 3.5, line, line + 0.06)
      }
    }
  },
  windows (pen) {
    // A wall with tall windows, a pale band of light above them and a skirting along the floor.
    block(pen, '#d3d0cb', 0, 360, -1, 21)
    for (let turn = 2; turn < 360; turn += 20) {
      block(pen, '#c0bdb7', turn - 0.4, 16.8, 1.1, 17.4)
      for (let pane = 0; pane < 3; pane++) {
        const { context, x, y } = pen, glass = context.createLinearGradient(0, y(17), 0, y(1.5))
        glass.addColorStop(0, '#f8fafb')
        glass.addColorStop(1, '#e4eaed')
        context.fillStyle = glass
        const at = turn + pane * 5.4
        context.fillRect(x(at), y(17), x(at + 5.2) - x(at), y(1.5) - y(17))
        block(pen, '#c0bdb7', at, 5.2, 11.9, 12.15)
      }
    }
    block(pen, '#f3f1ed', 0, 360, 19.4, 20.4)
    block(pen, '#b5b1ab', 0, 360, -1, 0.5)
  }
}

const dome = ({ sky, horizon, haze }, width) => {
  const canvas = document.createElement('canvas'), height = 1024
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  const x = (turn) => turn / 360 * width
  const y = (elevation) => (SKY.to - elevation) / (SKY.to - SKY.from) * height
  const gradient = context.createLinearGradient(0, y(SKY.to), 0, y(SKY.from))
  for (const [elevation, colour] of sky) gradient.addColorStop(y(elevation) / height, colour)
  context.fillStyle = gradient
  context.fillRect(0, 0, width, height)
  HORIZONS[horizon]?.({ context, x, y })
  // What stands on the ground starts in the ground's own haze, so the two meet without a line.
  if (horizon) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(haze.slice(i, i + 2), 16)), top = { windows: 0.4, depot: 0.5, dusk: 0.9 }[horizon] ?? 1.2
    const mist = context.createLinearGradient(0, y(top), 0, y(0))
    mist.addColorStop(0, `rgba(${r},${g},${b},0)`)
    mist.addColorStop(1, `rgba(${r},${g},${b},0.8)`)
    context.fillStyle = mist
    context.fillRect(0, y(top), width, height)
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  const geometry = new THREE.SphereGeometry(STAGE_RADIUS, SEGMENTS, 40, 0, Math.PI * 2, 0, Math.PI * (90 - SKY.from) / 180)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const elevation = Math.asin(Math.max(-1, Math.min(1, position.getY(i) / STAGE_RADIUS))) * 180 / Math.PI
    uv.setY(i, (elevation - SKY.from) / (SKY.to - SKY.from))
  }
  const mesh = new THREE.Mesh(geometry, flat({ map, side: THREE.BackSide }))
  mesh.position.y = -0.02
  mesh.renderOrder = -10
  return mesh
}

/** The place itself, to add to the scene: `{ group, dispose }`. */
export const createStageSetting = (id, { software = false } = {}) => {
  const setting = SETTINGS[id], group = new THREE.Group()
  const round = [dome(setting, software ? 2048 : 4096), groundRing(setting)]
  // Turned a little, so no seam between two segments falls exactly down the middle of a front
  // or a side view, where the software renderer can leave a gap a pixel wide.
  for (const mesh of round) mesh.rotation.y = 0.05
  group.add(...round)
  if (setting.surface) group.add(groundDetail(setting, software))
  if (setting.surface && setting.surface !== 'tiles' && !software) group.add(grain())
  for (const mesh of group.children) mesh.frustumCulled = false
  return {
    group,
    dispose () {
      group.removeFromParent()
      for (const { geometry, material } of group.children) { geometry.dispose(); material.map?.dispose(); material.dispose() }
    }
  }
}

/** Gives the scene's lamps the light of a backdrop; a plain one has the light it always had. */
export const lightStage = ({ sun, fill, hemisphere }, lights = PLAIN_LIGHT) => {
  for (const [lamp, { colour, intensity, position }] of [[sun, lights.sun], [fill, lights.fill]]) {
    lamp.color.set(colour)
    lamp.intensity = intensity
    lamp.position.set(...position)
  }
  hemisphere.color.set(lights.hemisphere.sky)
  hemisphere.groundColor.set(lights.hemisphere.ground)
}
