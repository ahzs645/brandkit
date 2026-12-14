// Original display meshes. See src/mockups/models/NOTICES.md for dimension
// references. The coordinates below are in metres, measured from the nose.
// Run with node scripts/build-fleet.mjs. No manufacturer assets are embedded.
import * as T from 'three'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { rasterizeModelScene, fitModelPerspectiveCamera } from '../src/mockups/model-preview.js'

globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer()
    this.onloadend()
  }
}

// Sections along the centre line: distance, crown, half breadth, shoulder.
const sprinter = [
  [0, 1.07, 0.63, 0.94],
  [0.05, 1.16, 0.76, 1.01],
  [0.14, 1.24, 0.84, 1.09],
  [0.3, 1.31, 0.92, 1.16],
  [0.66, 1.42, 0.98, 1.25],
  [0.82, 1.48, 1, 1.29],
  [1.18, 1.87, 1.01, 1.31],
  [1.64, 2.36, 1.01, 1.32],
  [1.83, 2.52, 1.01, 1.32],
  [2.02, 2.64, 1.01, 1.32],
  [2.24, 2.703, 1.01, 1.32],
  [2.55, 2.72, 1.01, 1.32],
  [4.8, 2.72, 1.01, 1.32],
  [5.61, 2.706, 1, 1.32],
  [5.79, 2.686, 0.98, 1.32],
  [5.87, 2.613, 0.956, 1.31],
  [5.944, 2.48, 0.85, 1.3]
]
const model3 = [
  [0, 0.582, 0.58, 0.454],
  [0.05, 0.644, 0.682, 0.5],
  [0.165, 0.706, 0.794, 0.56],
  [0.345, 0.778, 0.864, 0.645],
  [0.64, 0.855, 0.912, 0.748],
  [0.86, 0.888, 0.925, 0.792],
  [1.19, 0.93, 0.908, 0.84],
  [1.35, 0.99, 0.9, 0.86],
  [1.72, 1.205, 0.895, 0.883],
  [2.04, 1.353, 0.895, 0.901],
  [2.38, 1.427, 0.894, 0.922],
  [2.59, 1.44, 0.893, 0.94],
  [2.86, 1.425, 0.896, 0.953],
  [3.13, 1.39, 0.902, 0.973],
  [3.5, 1.306, 0.917, 1.0],
  [3.82, 1.208, 0.925, 1.024],
  [4.18, 1.08, 0.922, 1.01],
  [4.43, 1.026, 0.9, 0.975],
  [4.57, 1.012, 0.868, 0.917],
  [4.67, 0.973, 0.8, 0.844],
  [4.72, 0.865, 0.706, 0.792]
]
const palette = {
  paint: 0xe1e8ef,
  tyre: 0x202125,
  tread: 0x292a2d,
  trim: 0x262a2e,
  underbody: 0x111419,
  seal: 0x101317,
  glass: 0x243848,
  alloy: 0xa8afb5,
  rim: 0xdee1e5,
  disc: 0x50585c,
  red: 0x991328,
  stop: 0xff4552,
  lens: 0x728493,
  led: 0xf5fcff,
  indicator: 0xf39c31,
  seam: 0x505962,
  reflection: 0x3c5260
}
const V = (x, y, z) => new T.Vector3(x, y, z)
const mix = (a, b, t) => a + (b - a) * t
const clamp = (t) => Math.max(0, Math.min(1, t))
const arc = (t) => Math.PI * 2 * t
const range = (n) => Array.from({ length: n }, (_, i) => i)
const sample = (table, x, dimension) => {
  let i = 0
  while (i < table.length - 2 && table[i + 1][0] < x) i++
  const a = table[i],
    b = table[i + 1],
    h = b[0] - a[0]
  const t = clamp((x - a[0]) / h)
  const slope = (p, q) => (q[dimension] - p[dimension]) / (q[0] - p[0])
  const m = slope(a, b)
  const tangent = (v) => (m * v > 0 ? (2 * m * v) / (m + v) : 0)
  const left = i ? tangent(slope(table[i - 1], a)) : m
  const right = table[i + 2] ? tangent(slope(b, table[i + 2])) : m
  return mix(a[dimension], b[dimension], t * t * (3 - 2 * t)) + h * t * (1 - t) * (left * (1 - t) - right * t)
}

function build(van) {
  const table = van ? sprinter : model3
  const length = table.at(-1)[0],
    floor = van ? 0.32 : 0.143
  const axles = van ? [0.98, 4.638] : [0.868, 3.743]
  const radius = van ? 0.375 : 0.334
  const arch = radius + (van ? 0.078 : 0.049)
  const parts = new Map()
  const add = (mat, g) => {
    const geometry = g.index ? g.toNonIndexed() : g
    geometry.deleteAttribute('uv')
    if (!parts.has(mat)) parts.set(mat, [])
    parts.get(mat).push(geometry)
  }
  const grid = (mat, columns, rows, fn, reverse = false) => {
    const pts = [],
      index = []
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= columns; i++) {
        pts.push(fn(i / columns, j / rows))
        const a = i + j * (columns + 1),
          b = a + columns + 1
        if (i < columns && j < rows) index.push(...(reverse ? [a, b, a + 1, b, b + 1, a + 1] : [a, a + 1, b, b, a + 1, b + 1]))
      }
    const g = new T.BufferGeometry().setFromPoints(pts).setIndex(index)
    g.computeVertexNormals()
    add(mat, g)
  }
  const tube = (mat, points, r = 0.005, closed = false) => {
    const path = new T.CatmullRomCurve3(points, closed, 'catmullrom', 0.18)
    add(mat, new T.TubeGeometry(path, Math.max(6, points.length * 2), r, 5, closed))
  }
  const box = (mat, x, y, z, l, h, w, r = 0, angle = 0) => {
    const g = r ? new RoundedBoxGeometry(l, h, w, 1, r) : new T.BoxGeometry(l, h, w)
    add(mat, g.rotateZ(angle).translate(x, y, z))
  }
  const oval = (mat, x, y, z, l, h, w) => add(mat, new T.SphereGeometry(1, 18, 10).scale(l, h, w).translate(x, y, z))
  const width = (x) => sample(table, x, 2)
  const roof = (x) => sample(table, x, 1)
  const rail = (x) => sample(table, x, 3)
  const archDistance = (x) => Math.min(...axles.map((c) => Math.abs(x - c)))
  const archY = (x) => (archDistance(x) < arch ? radius + Math.sqrt(Math.max(0, arch ** 2 - archDistance(x) ** 2)) : floor)
  const flank = (x, y) => {
    const f = clamp((y - floor) / (rail(x) - floor))
    const bulge = clamp(1 - Math.abs(Math.hypot(archDistance(x), y - radius) - arch) / 0.13)
    return (
      width(x) -
      0.048 * (1 - f) ** 3 -
      0.008 * f ** 9 +
      (van ? 0.021 : 0.008) * bulge -
      0.006 * Math.exp(-(((y - (van ? 1.178 : 0.32 + 0.043 * x)) / 0.019) ** 2))
    )
  }
  // Two broad surfaces meet at the beltline. The upper section rounds
  // progressively from the roof into the pillars and door glass.
  const upper = (x, t, s) => {
    const height = roof(x) - rail(x),
      k = clamp((height - 0.095) / (van ? 0.53 : 0.24))
    const w = flank(x, rail(x)),
      edge = van ? 0.862 : 0.769
    const u = t < 0.7 ? (edge * t) / 0.7 : mix(edge, 1, Math.sin(((t - 0.7) * Math.PI) / 0.6))
    const z = mix(t, u, k) * w
    const drop = t < 0.7 ? 0.062 * (t / 0.7) ** 2 : 0.062 + 0.938 * ((t - 0.7) / 0.3) ** (van ? 1.84 : 1.58)
    return V(x, roof(x) - height * mix(t ** 3, drop, k), s * z)
  }
  const at = (x, y, s, d = 0.005) => {
    if (y <= rail(x)) return V(x, y, s * (flank(x, y) + d))
    let lo = 0,
      hi = 1
    for (let i = 0; i < 18; i++) {
      const mid = (lo + hi) / 2
      if (upper(x, mid, s).y > y) lo = mid
      else hi = mid
    }
    const p = upper(x, (lo + hi) / 2, s)
    p.z += s * d
    return p
  }
  const steps = [
    ...new Set([
      ...range(105).map((i) => (length * i) / 104),
      ...table.map((a) => a[0]),
      ...axles.flatMap((c) => range(35).map((i) => c + arch * Math.cos((Math.PI * i) / 34)))
    ])
  ].sort((a, b) => a - b)
  const station = (u) => steps[Math.round(u * (steps.length - 1))]
  box('underbody', length / 2, floor - 0.003, 0, length - 0.24, 0.042, van ? 1.53 : 1.38, 0.018)
  for (const s of [-1, 1]) {
    // The body has real wheel openings. Split at the vertical edges of each arch.
    const cuts = [0, ...axles.flatMap((c) => [c - arch, c + arch]), length]
    for (let i = 1; i < cuts.length; i++) {
      const xs = steps.filter((x) => x >= cuts[i - 1] && x <= cuts[i])
      const foot = (x) => (i % 2 === 0 ? radius + Math.sqrt(Math.max(0, arch ** 2 - archDistance(x) ** 2)) : floor)
      grid(
        'paint',
        xs.length - 1,
        18,
        (u, v) => {
          const x = xs[Math.round(u * (xs.length - 1))],
            y = mix(foot(x), rail(x), v)
          return V(x, y, s * flank(x, y))
        },
        s < 0
      )
      if (i % 2) {
        grid(
          van ? 'trim' : 'underbody',
          xs.length - 1,
          1,
          (u, v) => {
            const x = xs[Math.round(u * (xs.length - 1))]
            return V(x, floor - 0.023 * v, s * (flank(x, floor) - v * 0.19))
          },
          s > 0
        )
      }
    }
    grid('paint', steps.length - 1, 22, (u, v) => upper(station(u), 1 - v, s), s < 0)
    for (const x of [0, length]) {
      grid(
        'paint',
        14,
        30,
        (u, v) => {
          const p = v <= 0.48 ? at(x, mix(floor, rail(x), v / 0.48), s, 0) : upper(x, (1 - v) / 0.52, s)
          p.z *= u
          return p
        },
        (x === 0) === s < 0
      )
    }
    for (const c of axles) {
      const edge = range(41).map((i) => {
        const a = (Math.PI * i) / 40
        return at(c + Math.cos(a) * arch, radius + Math.sin(a) * arch, s, 0.002)
      })
      tube(van ? 'trim' : 'seam', edge, van ? 0.015 : 0.006)
      grid(
        'underbody',
        40,
        1,
        (u, v) => {
          const p = edge[Math.round(u * 40)].clone()
          p.z -= s * v * 0.36
          return p
        },
        s < 0
      )
      const centre = van ? 0.87 : 0.792,
        tyreWidth = van ? 0.232 : 0.228,
        rim = van ? 0.218 : 0.239
      const outer = centre + tyreWidth / 2
      const cyl = (mat, r, z, d, n = 40) =>
        add(mat, new T.CylinderGeometry(r, r, d, n).rotateX(Math.PI / 2).translate(c, radius, s * z))
      const ring = (mat, r, z, t) => add(mat, new T.TorusGeometry(r, t, 6, 48).translate(c, radius, s * z))
      box('underbody', c, (floor + radius) / 2, s * (centre - 0.147), 2 * arch, radius - floor, 0.075)
      grid(
        'underbody',
        36,
        1,
        (u, v) => {
          const x = c + arch * (2 * u - 1)
          return V(x, mix(floor, radius + Math.sqrt(Math.max(0, arch ** 2 - (x - c) ** 2)), v), s * (centre - 0.17))
        },
        s < 0
      )
      cyl('tyre', radius - 0.012, centre, tyreWidth - 0.03, 56)
      const tyre = [
        [rim, -0.5],
        [radius - 0.054, -0.49],
        [radius - 0.016, -0.435],
        [radius, -0.34],
        [radius, 0.34],
        [radius - 0.012, 0.43],
        [radius - 0.044, 0.493],
        [rim + 0.024, 0.521],
        [rim, 0.51]
      ]
      grid(
        'tyre',
        60,
        tyre.length - 1,
        (u, v) => {
          const [r, z] = tyre[Math.round(v * (tyre.length - 1))]
          return V(c + r * Math.cos(arc(u)), radius + r * Math.sin(arc(u)), s * (centre + tyreWidth * z))
        },
        s < 0
      )
      ring('tread', rim + 0.021, outer + 0.004, 0.004)
      ring('rim', rim, outer, 0.009)
      cyl('seal', rim, outer - 0.037, 0.07)
      cyl('disc', rim * 0.77, outer - 0.011, 0.02)
      if (van) {
        cyl('alloy', rim - 0.009, outer, 0.018)
        for (const a of range(14).map((i) => arc(i / 14)))
          oval('underbody', c + 0.159 * Math.cos(a), radius + 0.159 * Math.sin(a), s * (outer + 0.009), 0.027, 0.027, 0.003)
      } else {
        for (const a of range(10).map((i) => arc(i / 10))) {
          const g = new T.BoxGeometry(0.188, 0.033, 0.025).translate(0.139, 0, 0).rotateZ(a)
          add('alloy', g.translate(c, radius, s * (outer + 0.009)))
          add(
            'rim',
            new T.BoxGeometry(0.125, 0.012, 0.018)
              .rotateZ(0.21)
              .translate(0.166, 0.03, 0)
              .rotateZ(a)
              .translate(c, radius, s * (outer + 0.009))
          )
        }
      }
      cyl('trim', 0.083, outer + 0.012, 0.024, 24)
      cyl('alloy', 0.046, outer + 0.025, 0.01, 20)
      for (const a of range(5).map((i) => arc(i / 5)))
        oval('rim', c + 0.065 * Math.cos(a), radius + 0.065 * Math.sin(a), s * (outer + 0.026), 0.009, 0.009, 0.005)
    }
    const line = (pts, r = 0.005, mat = 'seam', closed = false, d = 0.006) =>
      tube(
        mat,
        pts.map(([x, y]) => at(x, y, s, d)),
        r,
        closed
      )
    const pane = (rows, mat = 'glass') => {
      const xs = rows.map(([x]) => x)
      grid(
        mat,
        32,
        9,
        (u, v) => {
          const x = mix(xs[0], xs.at(-1), u)
          return at(x, mix(sample(rows, x, 1), sample(rows, x, 2), v), s, 0.012)
        },
        s < 0
      )
      line([...rows.map(([x, y]) => [x, y]), ...rows.toReversed().map(([x, , y]) => [x, y])], 0.014, 'seal', true, 0.014)
    }
    if (van) {
      pane([
        [0.95, 1.371, 1.39],
        [1.15, 1.383, 1.62],
        [1.46, 1.428, 1.95],
        [1.71, 1.485, 2.173],
        [1.9, 1.53, 2.208],
        [2.113, 1.586, 2.199],
        [2.139, 1.67, 2.125]
      ])
      line(
        [
          [1.226, 1.398],
          [1.29, 1.788]
        ],
        0.018,
        'trim',
        false,
        0.019
      )
      line(
        [
          [1.024, 0.833],
          [1.035, 1.02],
          [1.08, 1.38],
          [1.78, 2.29],
          [2.21, 2.31],
          [2.266, 1.43],
          [2.273, 0.8],
          [2.273, 0.352],
          [1.48, 0.352],
          [1.48, 0.58]
        ],
        0.006
      )
      line(
        [
          [2.337, 0.35],
          [2.338, 1.39],
          [2.338, 1.73],
          [2.338, 1.96],
          [2.359, 2.176],
          [2.364, 2.324],
          [2.38, 2.44],
          [3.86, 2.44],
          [3.89, 2.368],
          [3.892, 2.13],
          [3.91, 1.78],
          [3.919, 1.39],
          [3.927, 0.785],
          [3.927, 0.348],
          [3.4, 0.348],
          [2.338, 0.35]
        ],
        0.006
      )
      const inset = [
        [2.46, 1.54],
        [2.474, 2.127],
        [2.531, 2.19],
        [3.91, 2.196],
        [5.54, 2.19],
        [5.64, 2.13],
        [5.676, 1.534],
        [5.605, 1.45],
        [3.92, 1.435],
        [2.537, 1.45]
      ]
      // Use short segments for the pressed cargo panel outline.
      for (let i = 0; i < inset.length; i++) {
        const a = inset[i],
          b = inset[(i + 1) % inset.length]
        line(
          range(10).map((j) => a.map((p, k) => mix(p, b[k], j / 9))),
          0.005,
          'alloy'
        )
      }
      line(
        [
          [3.96, 1.357],
          [4.55, 1.357],
          [5.5, 1.357]
        ],
        0.014,
        'disc'
      )
      for (const x of [2.027, 2.579]) oval('trim', x, 1.226, s * 1.009, 0.123, 0.038, 0.029)
      grid(
        'trim',
        steps.length - 1,
        2,
        (u, v) => {
          const x = station(u)
          return at(x, Math.max(archY(x), 0.58 + v * 0.186), s, 0.014)
        },
        s < 0
      )
      line(
        [
          [2.338, 2.452],
          [3.83, 2.452],
          [5.563, 2.432]
        ],
        0.007,
        'alloy'
      )
      // Lower rocker seam and a recessed sliding door rail.
      box('trim', 2.827, 0.318, s * 0.952, 2.495, 0.075, 0.096, 0.026)
      box('red', 5.827, 1.133, s * 0.96, 0.142, 0.66, 0.04, 0.02)
      box('stop', 5.838, 1.32, s * 0.986, 0.081, 0.204, 0.01)
      box('rim', 5.819, 1.12, s * 0.983, 0.092, 0.065, 0.01)
    } else {
      pane([
        [1.423, 0.922, 0.937],
        [1.55, 0.929, 1.015],
        [1.822, 0.951, 1.16],
        [2.1, 0.972, 1.265],
        [2.36, 0.986, 1.324],
        [2.543, 0.995, 1.338]
      ])
      pane([
        [2.634, 1, 1.338],
        [2.865, 1.017, 1.328],
        [3.22, 1.04, 1.263],
        [3.464, 1.063, 1.196],
        [3.74, 1.105, 1.127]
      ])
      line(
        [
          [3.36, 1.058],
          [3.43, 1.193]
        ],
        0.021,
        'trim',
        false,
        0.019
      )
      line(
        [
          [1.426, 0.927],
          [1.392, 0.827],
          [1.408, 0.34],
          [1.469, 0.225],
          [2.58, 0.219],
          [3.06, 0.22],
          [3.19, 0.295],
          [3.293, 0.609],
          [3.46, 0.951],
          [3.53, 1.072]
        ],
        0.005
      )
      line(
        [
          [2.58, 0.219],
          [2.56, 0.65],
          [2.583, 0.995],
          [2.591, 1.34]
        ],
        0.005
      )
      for (const x of [2.356, 3.33])
        box('trim', x, rail(x) - 0.037, s * (flank(x, rail(x) - 0.037) + 0.008), 0.197, 0.019, 0.014, 0.006, 0.085)
      box('trim', 2.31, 0.159, s * 0.841, 2.06, 0.047, 0.103, 0.021)
      line(
        [
          [4.28, 0.97],
          [4.36, 0.936],
          [4.45, 0.899],
          [4.54, 0.878],
          [4.63, 0.869],
          [4.69, 0.85],
          [4.72, 0.829]
        ],
        0.042,
        'red',
        false,
        0.001
      )
      line(
        [
          [4.28, 0.981],
          [4.36, 0.964],
          [4.45, 0.942],
          [4.54, 0.92],
          [4.63, 0.903],
          [4.69, 0.862],
          [4.72, 0.85]
        ],
        0.012,
        'stop',
        false,
        0.038
      )
    }
    const x = van ? 1.205 : 1.678,
      y = van ? 1.5 : 0.974,
      z = van ? 1.13 : 0.965
    tube('trim', [at(x - 0.064, y - 0.078, s), V(x - 0.03, y - 0.035, s * z), V(x, y, s * z)], van ? 0.034 : 0.022)
    if (van) {
      box('trim', x, y + 0.094, s * z, 0.159, 0.303, 0.161, 0.053)
      box('lens', x + 0.079, y + 0.106, s * z, 0.015, 0.24, 0.137, 0.007)
      box('led', x - 0.077, y + 0.013, s * z, 0.009, 0.024, 0.126)
    } else {
      oval('trim', x, y + 0.019, s * z, 0.096, 0.052, 0.101)
      oval('alloy', x - 0.009, y + 0.04, s * z, 0.095, 0.036, 0.099)
    }
  }
  // Follow the same loft for glazing so the windshield conforms to the roof.
  const across = (x, t, offset = 0.011) => {
    const p = upper(x, Math.abs(t), t < 0 ? -1 : 1)
    p.y += offset
    return p
  }
  function glazing(start, end, lo, hi, curve, mat = 'glass') {
    const point = (u, v) => {
      const q = (v - 0.5) * 2
      const x = mix(start, end, u) + curve * q * q
      return across(x, q * mix(lo, hi, u))
    }
    grid(mat, 36, 28, point, true)
    for (const q of [0, 1]) {
      tube(
        'seal',
        range(31).map((i) => point(q, i / 30)),
        0.012
      )
      tube(
        'seal',
        range(35).map((i) => point(i / 34, q)),
        0.014
      )
    }
  }
  if (van) {
    glazing(0.797, 1.62, 0.84, 0.745, 0.062)
    for (const z of [-0.36, 0.36]) tube('trim', [V(0.769, 1.454, z - 0.29), V(0.775, 1.475, z), V(0.809, 1.488, z + 0.297)], 0.012)
    box('trim', 0.068, 0.585, 0, 0.219, 0.555, 1.65, 0.093)
    box('underbody', -0.038, 0.562, 0, 0.021, 0.154, 1.06, 0.009)
    for (const y of [0.525, 0.581]) box('disc', -0.053, y, 0, 0.008, 0.012, 1.014)
    box('seal', 0.011, 0.947, 0, 0.108, 0.4, 1.103, 0.052)
    for (const y of [0.835, 0.911, 0.994, 1.069]) box('disc', -0.047, y, 0, 0.015, 0.032, y - 0.018, 0.007)
    for (const s of [-1, 1]) {
      box('trim', 0.167, 0.575, s * 0.808, 0.3, 0.495, 0.2, 0.064)
      box('lens', 0.037, 1.051, s * 0.651, 0.168, 0.194, 0.25, 0.057)
      tube('lens', [V(0.018, 1.06, s * 0.734), V(0.112, 1.085, s * 0.827), V(0.265, 1.137, s * 0.887)], 0.047)
      tube('led', [V(-0.051, 1.081, s * 0.676), V(0.036, 1.12, s * 0.792), V(0.178, 1.158, s * 0.863)], 0.014)
      box('led', -0.049, 1.076, s * 0.654, 0.01, 0.043, 0.202, 0.005)
      box('indicator', 0.069, 1.055, s * 0.795, 0.063, 0.053, 0.014)
      box('lens', -0.029, 0.48, s * 0.654, 0.019, 0.063, 0.14, 0.009)
      box('red', length, 1.15, s * 0.806, 0.032, 0.633, 0.097, 0.014)
      box('stop', length + 0.017, 1.32, s * 0.804, 0.011, 0.233, 0.067)
    }
    box('trim', length - 0.053, 0.445, 0, 0.223, 0.26, 1.867, 0.046)
    box('seam', length + 0.003, 1.465, 0, 0.009, 2.058, 0.012)
    box('trim', length + 0.014, 1.05, -0.157, 0.03, 0.053, 0.173, 0.014)
    box('trim', length + 0.015, 0.833, 0.34, 0.03, 0.183, 0.459, 0.008)
    box('alloy', length + 0.034, 0.831, 0.34, 0.01, 0.127, 0.37)
    box('stop', length + 0.009, 2.44, 0, 0.031, 0.054, 0.418, 0.012)
  } else {
    glazing(1.287, 2.162, 0.807, 0.733, 0.073)
    glazing(2.193, 3.198, 0.73, 0.723, 0.064, 'seal')
    glazing(3.225, 4.158, 0.714, 0.78, -0.072)
    // Lead the nose down into the lower intake.
    grid('paint', 30, 12, (u, v) => {
      const z = 0.675 * (u * 2 - 1),
        bend = (z / 0.675) ** 4
      return V(0.007 - 0.041 * Math.sin(v * Math.PI) + bend * 0.064, 0.281 + v * (0.301 - 0.03 * bend), z)
    })
    box('seal', -0.025, 0.292, 0, 0.022, 0.101, 1.122, 0.011)
    box('trim', 0.049, 0.194, 0, 0.129, 0.056, 1.254, 0.024)
    for (const s of [-1, 1]) {
      const lamp = [
        [0.012, 0.548, 0.388],
        [0.055, 0.574, 0.549],
        [0.128, 0.607, 0.689],
        [0.228, 0.651, 0.771],
        [0.34, 0.687, 0.831]
      ]
      for (const [offset, r, m, d] of [
        [0, 0.046, 'seal', 0.002],
        [0.006, 0.031, 'lens', 0.023],
        [0.024, 0.012, 'led', 0.035]
      ]) {
        tube(
          m,
          lamp.map(([x, y, z]) => V(x - d, y + offset, s * (z + d * 0.65))),
          r
        )
      }
      tube('trim', [V(0.018, 0.565, s * 0.399), V(0.004, 0.546, s * 0.17), V(0.002, 0.544, 0)], 0.0035)
      tube('trim', [V(0.016, 0.265, s * 0.557), V(0.057, 0.267, s * 0.682), V(0.19, 0.35, s * 0.79)], 0.018)
      box('red', length + 0.005, 0.827, s * 0.497, 0.045, 0.122, 0.443, 0.021)
      box('stop', length + 0.031, 0.853, s * 0.497, 0.013, 0.027, 0.394)
      tube(
        'seam',
        range(15).map((i) => across(0.268 + i * 0.071, s * (0.735 - 0.012 * i), 0.003)),
        0.0038
      )
    }
    box('trim', length - 0.013, 0.287, 0, 0.084, 0.167, 1.437, 0.035)
    box('seal', length + 0.007, 0.629, 0, 0.026, 0.172, 0.447, 0.012)
    box('rim', length + 0.026, 0.63, 0, 0.013, 0.132, 0.374, 0.006)
  }
  const group = new T.Group()
  for (const [name, geometries] of parts) {
    const g = mergeVertices(mergeGeometries(geometries), 0.00001)
    const normals = g.attributes.normal
    for (let i = 0; i < normals.count; i++) {
      if (V().fromBufferAttribute(normals, i).lengthSq() < 0.5) normals.setXYZ(i, 0, 1, 0)
    }
    const mat = new T.MeshStandardMaterial({
      name,
      color: palette[name],
      roughness: ['paint', 'glass', 'lens'].includes(name) ? 0.24 : 0.62,
      metalness: ['rim', 'alloy', 'disc'].includes(name) ? 0.74 : 0.08
    })
    const mesh = new T.Mesh(g, mat)
    mesh.name = name
    group.add(mesh)
  }
  // Set the bumper endpoints and mirror envelope without shifting the axles.
  const bounds = new T.Box3().setFromObject(group)
  for (const obj of group.children) {
    const p = obj.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        z = p.getZ(i)
      if (x < 0.49) x = mix(0, 0.49, (x - bounds.min.x) / (0.49 - bounds.min.x))
      if (x > length - 0.5) x = mix(length - 0.5, length, (x - length + 0.5) / (bounds.max.x - length + 0.5))
      const limit = van ? 1.04 : 0.93
      if (Math.abs(z) > limit) z = Math.sign(z) * mix(limit, van ? 1.1684 : 1.0445, (Math.abs(z) - limit) / (bounds.max.z - limit))
      p.setXYZ(i, x, p.getY(i) * (van ? 1 : 1.44 / bounds.max.y), z)
    }
    obj.geometry.computeBoundingBox()
  }
  return group
}
for (const id of ['sprinter-144', 'model-3']) {
  const group = build(id === 'sprinter-144')
  const bytes = Buffer.from(await new GLTFExporter().parseAsync(group, { binary: true }))
  const out = new URL('../src/mockups/models/', import.meta.url)
  writeFileSync(new URL(id + '.glb', out), bytes)
  console.log(id, bytes.length, createHash('sha256').update(bytes).digest('hex'))
  const scene = new T.Scene()
  scene.background = new T.Color('#edf0f3')
  scene.add(group)
  const bounds = new T.Box3().setFromObject(group),
    centre = bounds.getCenter(V())
  console.log(bounds.getSize(V()).toArray())
  const light = new T.DirectionalLight('#ffffff', 2)
  light.position.set(-3, 5, 4)
  scene.add(light)
  const fill = new T.DirectionalLight('#ffffff', 1.8)
  fill.position.set(3, 4, -2)
  scene.add(fill)
  for (const [view, dir] of [
    ['angle', [-5.8, 2.8, 6.8]],
    ['side', [0, 0, 10]],
    ['front', [-10, 0, 0]],
    ['rear', [10, 0, 0]]
  ]) {
    if (view !== 'angle' && !process.env.FLEET_PROOFS) continue
    const camera = new T.PerspectiveCamera(26, 1.6, 0.01, 50)
    camera.position.copy(centre).add(V(...dir))
    camera.lookAt(centre)
    fitModelPerspectiveCamera(camera, bounds, centre, 0.9)
    const { data } = rasterizeModelScene(scene, camera, { width: 1280, height: 800 })
    const cmd = ['-size', '1280x800', '-depth', '8', 'rgba:-', '-resize', '640x400']
    if (view === 'angle') execFileSync('convert', [...cmd, '-quality', '93', new URL(id + '.webp', out).pathname], { input: data })
    if (process.env.FLEET_PROOFS)
      execFileSync('convert', [...cmd, process.env.FLEET_PROOFS + '/' + id + '-' + view + '.png'], { input: data })
  }
}
