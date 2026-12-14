// Cross-sections of the pressed body panels. Coordinates in millimetres,
// measured in the same frame as the wheel and artwork anchors.
import { C10 } from '../src/mockups/c10.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { vec } from './fleet-mesh.mjs'

// A row follows the length of a stamping, columns follow its cross-section.
// Reverse the winding on the opposite side to keep the outside visible.
function skin(add, role, rows, reverse = false) {
  const points = rows.flat().map((p) => vec(...p))
  const cols = rows[0].length,
    index = []
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < cols - 1; j++) {
      const a = i * cols + j,
        b = a + cols
      index.push(a, b, b + 1, a, b + 1, a + 1)
    }
  if (reverse) index.reverse()
  const geom = new T.BufferGeometry().setFromPoints(points)
  geom.setIndex(index)
  geom.computeVertexNormals()
  add(role, geom)
}

// A returned inner edge, a rolled lip and an outer shoulder that falls
// back to the panel. The seal and highlights follow the same arch.
export function wheelLip(
  shop,
  { x, y, rx, ry, exponent = 2.55, side, body, flare, band, black = false, liner = false }
) {
  const { add, arch, wire } = shop
  const curve = (d, z) =>
    arch(x, y, rx + d * band, ry + d * band, 38, exponent).map(([u, v]) => [u, v, side * (body + z * flare)])
  const profile = [
    [0, -0.32],
    [0, 0.75],
    [0.065, 0.92],
    [0.14, 1],
    [0.28, 0.98],
    [0.55, 0.65],
    [0.85, 0.16],
    [1, -0.04]
  ]
  skin(
    add,
    black ? 'black' : 'paint',
    profile.map(([d, z]) => curve(d, z)),
    side < 0
  )
  wire('seam', curve(0.055, 0.94), black ? 8 : 5)
  wire(black ? 'chassis' : 'seam', curve(0.94, 0.07), black ? 7 : 4)
  // Line the opening back to the inner wheelhouse. At oblique angles
  // this return closes the gap between the wheel tub and the flared lip.
  if (liner) skin(add, 'tyre', [curve(0, (838 - body) / flare), curve(0, -0.31)], side > 0)
  for (const edge of [0, 38])
    wire(
      'seam',
      profile.slice(1).map(([d, z]) => curve(d, z)[edge]),
      4
    )
}

// The 1967 long bed supplies proportions and the wrap of the cab seams.
// The ministry drawing supplies the lamp posts, divided glass and step.
export function buildPickup(shop) {
  const { part, block, profile, arch, wire, add, rod, wheels, windscreen, handle } = shop
  const {
    front,
    rear,
    radius,
    archBase,
    archWidth,
    archHeight,
    archPower,
    sill,
    waist,
    rail,
    post,
    doorFront,
    doorBack
  } = C10
  const sides = [-1, 1]
  wheels([front, rear], radius, 821, 212)
  part('Chassis')
  block('chassis', 134, 378, 0, 5160, 171, 1436)
  // Axle cases and spring packs are visible below the bumper in elevation.
  for (const x of [front, rear]) {
    add('chassis', new T.SphereGeometry(141, 24, 14).scale(1.03, 1, 1.18).translate(x, radius, 0))
    for (const s of sides) {
      rod('chassis', vec(x, 284, s * 670), vec(x, 341, s * 138), 23)
      block('chassis', x - 293, 270, 636 * s, 643, 58, 75, 20)
    }
  }
  const well = (x) => arch(x, archBase, archWidth, archHeight, 40, archPower)
  for (const x of [front, rear]) {
    profile('tyre', arch(x, 365, 503, 489, 38, archPower), 0, 1706)
  }

  // The front fender, door and bed share one section at the belt. Each
  // station is [height, half width, aft face of the gate], in mm.
  const shoulder = [
    [874, 966, 5384],
    [917, 972, 5386],
    [932, 989, 5391],
    [944, 1012, 5393],
    [waist, 1021, 5393],
    [969, 1023, 5391],
    [987, 1019, 5383],
    [1013, 1006, 5364],
    [1046, 987, 5343],
    [1083, 973, 5332],
    [1158, 962, 5321],
    [1206, 956, 5315],
    [1221, 947, 5312],
    [rail, 931, 5306]
  ]
  const lowerWidth = 966
  part('Cab and front fenders')
  profile(
    'paint',
    [[101, sill + 15], [101, 902], [2645, 902], [2645, sill + 15], ...well(front)],
    0,
    2 * lowerWidth,
    14
  )
  // Core under the rounded bonnet. The sloping shoulder carries the
  // actual skin from the straight rocker to the window ledge.
  block('paint', 85, 812, 0, 2563, 406, 1824, 39)
  for (const s of sides) {
    skin(
      add,
      'paint',
      [106, 2646].map((x) => shoulder.map(([y, z]) => [x, y, z * s])),
      s < 0
    )
    const cap = (x) => shoulder.map(([y, z]) => [x, y, z * s])
    for (const x of [106, 2646])
      skin(add, 'paint', [cap(x), cap(x).map(([x, y]) => [x, y, 852 * s])], s > 0 === (x === 106))
  }
  block('paint', 99, 1198, 0, 2548, 32, 1865, 12)
  part('Grille and front bumper')
  block('metal', 0, 352, 0, 178, 168, 2008, 33)
  // Paired lamp surrounds and a full-width pressed grille frame.
  block('metal', 54, 557, 0, 69, 449, 1834, 34)
  block('black', 42, 602, 0, 28, 365, 1248, 14)
  for (let i = -11; i <= 11; i++) block('rim', 40, 613, 52 * i, 13, 344, 6)
  for (const y of [665, 722, 834, 891]) block('metal', 39, y, 0, 15, 10, 1230)
  block('metal', 34, 761, 0, 16, 44, 1248, 6)
  for (const s of sides) {
    const z = s * 761
    block('seam', 48, 597, z, 24, 372, 250, 12)
    rod('rim', vec(52, 819, z), vec(32, 819, z), 116, 40)
    rod('lamp', vec(32, 819, z), vec(29, 819, z), 96, 40)
    block('rim', 36, 611, z, 29, 74, 191, 9)
    block('amber', 32, 624, z, 13, 48, 163, 6)
    wire(
      'seam',
      [
        [124, 1232, s * 656],
        [1424, 1232, s * 656]
      ],
      3
    )
  }

  part('Cab roof')
  // A genuinely crowned roof, with raked front and back pillars.
  const cross = (y) => 925 - (y - rail) * 0.21
  const roof = [
    [1430, 1216],
    [1470, 1270],
    [1804, 1728],
    [1830, 1750],
    [1870, 1763],
    [1910, 1767],
    [2539, 1767],
    [2587, 1759],
    [2611, 1739],
    [2623, 1701],
    [2651, 1216]
  ]
  profile('paint', roof, 0, 1850, 13, (g) => {
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      p.setZ(i, (p.getZ(i) * cross(p.getY(i))) / 925)
    }
    g.computeVertexNormals()
  })
  const roofBands = [
    [-822, 1765],
    [-788, 1780],
    [-714, 1793],
    [-540, 1804],
    [-280, 1812],
    [0, 1815],
    [280, 1812],
    [540, 1804],
    [714, 1793],
    [788, 1780],
    [822, 1765]
  ]
  const dome = roofBands.map(([z, y]) => [
    [1815, 1735, z],
    [1850, y - 9, z],
    [1910, y, z],
    [2536, y, z],
    [2591, y - 11, z],
    [2621, 1730, z]
  ])
  skin(add, 'paint', dome)
  for (const i of [0, 5])
    skin(add, 'paint', [dome.map((line) => line[i]), dome.map((line) => [line[i][0], 1700, line[i][2]])], i === 0)
  part('Split rear window and windscreen')
  windscreen(1434, 1252, 1774, 1715, 875, 777)
  // Rounded corners on the raked cab and door glass. The seal is set
  // against the stamping and the pane sits just outside its face.
  function glass(corners, project, axis) {
    const boundary = []
    for (const [i, corner] of corners.entries()) {
      const pivot = new T.Vector2(...corner)
      const near = (j) =>
        new T.Vector2(...corners[(i + j + 4) % 4])
          .sub(pivot)
          .setLength(i > 1 ? 61 : 23)
          .add(pivot)
      boundary.push(...new T.QuadraticBezierCurve(near(-1), pivot, near(1)).getPoints(7))
    }
    const centre = corners.reduce((v, p) => v.add(new T.Vector2(...p)), new T.Vector2()).multiplyScalar(0.25)
    for (const [role, inset, offset] of [
      ['seam', 0, 0],
      ['glass', 0.052, 5]
    ]) {
      const points = boundary.map((p) => project(p.clone().lerp(centre, inset), offset))
      const geo = new T.BufferGeometry().setFromPoints([project(centre, offset), ...points])
      const indices = points.flatMap((_, i) => [0, i + 1, 1 + ((i + 1) % points.length)])
      const v = points[1].clone().sub(points[0]).cross(points[10].clone().sub(points[0]))
      geo.setIndex(v.dot(axis) < 0 ? indices.reverse() : indices)
      geo.computeVertexNormals()
      add(role, geo)
    }
  }
  const back = (y) => 2666 - ((y - 1216) * 28) / 485
  glass(
    [
      [-766, 1306],
      [766, 1306],
      [694, 1707],
      [-694, 1707]
    ],
    ({ x: z, y }, off) => vec(back(y) + off, y, z),
    vec(1, 0, 0)
  )
  for (const z of [-271, 0, 271])
    wire(
      'seam',
      [
        [back(1307) + 7, 1307, z],
        [back(1708) + 7, 1708, z]
      ],
      12
    )

  for (const s of sides) {
    // Trace the opening on the full stamping, including the top,
    // the inward rake at the glass, and both returns over the waist.
    part('Cab door perimeter')
    const point = (x, y) => [x, y, s * (cross(y) + 7)]
    const a = doorFront,
      b = doorBack
    const jamb = (x) => shoulder.map(([y, z]) => [x, y, (z + 6) * s])
    const outline = [
      ...jamb(a),
      point(a + 28, 1272),
      point(1859, 1718),
      point(1884, 1739),
      point(1920, 1745),
      point(b - 62, 1745),
      point(b - 27, 1739),
      point(b - 11, 1716),
      point(b, 1266),
      ...jamb(b).reverse(),
      [b, 456, s * 972],
      [b - 6, 437, s * 972],
      [b - 22, 426, s * 972],
      [a + 20, 426, s * 972],
      [a + 4, 437, s * 972],
      [a, 459, s * 972]
    ]
    wire('seam', [...outline, outline[0]], 5)
    wire('seam', [point(1497, 1306), point(1819, 1742), point(1886, 1770), point(2563, 1770), point(2605, 1747)], 6)
    part('Cab glass and vent divider')
    glass(
      [
        [1586, 1266],
        [2495, 1266],
        [2495, 1700],
        [1894, 1700]
      ],
      ({ x, y }, off) => vec(x, y, (cross(y) + 5 + off) * s),
      vec(0, 0, s)
    )
    wire(
      'seam',
      [
        [1815, 1265, (cross(1265) + 14) * s],
        [1957, 1699, (cross(1699) + 14) * s]
      ],
      10
    )
    part('Door hardware')
    handle(2324, 1113, 969 * s)
    block('amber', 209, 752, s * 970, 146, 39, 16, 7)
    part('Door mirrors')
    wire(
      'metal',
      [
        [1663, 1095, s * 964],
        [1618, 1117, s * 1095],
        [1653, 1331, s * 1095]
      ],
      9
    )
    block('rim', 1581, 1223, s * 1095, 48, 216, 120, 18)
    block('glass', 1630, 1234, s * 1095, 6, 190, 102, 3)
    part('Cab mouldings')
    for (const j of [3, 4]) {
      const [y, z] = shoulder[j]
      wire(
        'seam',
        [
          [107, y, z * s],
          [2645, y, z * s]
        ],
        3
      )
    }
    wire(
      'seam',
      [
        [front + archWidth + 22, 489, 968 * s],
        [2642, 489, 968 * s]
      ],
      4
    )
  }

  part('Bed floor and tubs')
  block('paint', 2690, 388, 0, 65, 824, 1838, 14)
  block('bed', 2725, 555, 0, 2540, 81, 1742)
  // A recessed panel closes the narrow shadow gap between cab and box.
  block('chassis', 2630, 399, 0, 86, 791, 1785, 9)
  for (let n = -8; n <= 8; n++) block('bed', 2782, 636, 96 * n, 2430, 9, 31)
  const folded = [
    ...shoulder,
    [rail, 865, 5246],
    [1221, 849, 5236],
    [1208, 849, 5236],
    [1195, 865, 5250],
    [873, 865, 5250]
  ]
  for (const s of sides) {
    part('Fleetside bedsides')
    profile('paint', [[2695, sill + 15], [2695, 895], [5258, 895], [5258, sill + 15], ...well(rear)], s * 916, 100, 14)
    block('bed', 2750, 622, s * 866, 2498, 274, 14)
    profile('bed', arch(rear, 632, 527, 245, 38, 2.6), s * 767, 257, 22)
    const sweep = ([y, z, x]) => {
      const r = z - post
      const path = [
        [2690, y, z * s],
        [x - r, y, z * s]
      ]
      for (let j = 1; j <= 16; j++) {
        const a = (j * Math.PI) / 32
        path.push([x - r * (1 - Math.sin(a)), y, s * (post + r * Math.cos(a))])
      }
      return path
    }
    const strips = folded.map(sweep)
    skin(
      add,
      'paint',
      strips[0].map((_, i) => strips.map((row) => row[i])),
      s < 0
    )
    for (const i of [3, 4, 13, 14]) wire('seam', strips[i], i === 13 ? 5 : 3)
    wire(
      'seam',
      strips.slice(0, 15).map((row) => row[0]),
      4
    )
    wire(
      'seam',
      [
        [2690, 391, s * 968],
        [2690, 874, s * 968]
      ],
      4
    )
    block('paint', 2691, 832, s * 909, 41, 377, 115, 11)
    part('Rolled wheel arches')
    for (const x of [front, rear]) {
      wheelLip(shop, {
        x,
        y: archBase,
        rx: archWidth - 6,
        ry: archHeight - 6,
        exponent: archPower,
        side: s,
        body: lowerWidth,
        flare: 26,
        band: 28,
        liner: true
      })
    }
    for (const [x0, x1] of [
      [2698, rear - archWidth - 23],
      [rear + archWidth + 23, 5167]
    ]) {
      wire(
        'seam',
        [
          [x0, 489, 968 * s],
          [x1, 489, 968 * s]
        ],
        4
      )
    }

    part('Fleetside corner lamp')
    const corner = (y, d = 0) => {
      const arc = [[5167, y, s * (973 + d)]]
      for (let i = 0; i <= 16; i++) {
        const t = (i * Math.PI) / 32
        arc.push([5253 + (133 + d) * Math.sin(t), y, s * (post + (133 + d) * Math.cos(t))])
      }
      return arc
    }
    skin(add, 'paint', [corner(sill), corner(933)], s > 0)
    skin(add, 'seam', [corner(643, 2), corner(919, 2)], s > 0)
    skin(add, 'red', [corner(651, 6), corner(911, 6)], s > 0)
    skin(add, 'lamp', [corner(680, 7), corner(716, 7)], s > 0)
    for (const i of [0, 17]) wire('seam', [corner(647, 8)[i], corner(916, 8)[i]], 5)
    for (const y of [651, 911]) wire('seam', corner(y, 7), 4)
    for (const y of [sill, 933]) {
      const edge = corner(y)
      skin(add, 'paint', [edge, edge.map(([x, h, z]) => [x, h, z - s * 55])], (y === 933) === s > 0)
    }
    wire('seam', corner(489, 3), 4)
  }

  // A single, uninterrupted face under the logo and number. The two
  // vertical shut lines follow the roll to the top edge of the tailgate.
  part('C10 tailgate')
  const gate = [[403, 5384], [615, 5384], [628, 5389], [871, 5389], ...folded.map(([y, , x]) => [y, x])]
  skin(
    add,
    'paint',
    [-post, post].map((z) => gate.map(([y, x]) => [x, y, z])),
    true
  )
  block('paint', 5245, 395, 0, 112, 477, 2 * post, 12)
  for (const s of sides) {
    wire(
      'seam',
      gate.slice(0, 19).map(([y, x]) => [x + 6, y, s * post]),
      6
    )
  }
  // Continue the character line from both quarter panels below the lamps.
  wire(
    'seam',
    [
      [5387, 489, -post],
      [5387, 489, post]
    ],
    4
  )
  for (const i of [2, 7, 8, 17, 18]) {
    const [y, x] = gate[i]
    wire(
      'seam',
      [
        [x + 3, y, -post],
        [x + 3, y, post]
      ],
      3
    )
  }
  part('Inset gate handle')
  block('seam', 5390, 826, 0, 13, 103, 223, 6)
  block('paint', 5399, 838, 0, 6, 78, 195, 3)
  block('black', 5404, 879, 0, 11, 29, 177, 6)
  block('metal', 5412, 898, 0, 11, 12, 167, 4)
  pickupStep(shop)
}

// Separate the flat back wall, blank licence plate, cheek returns and
// tread in the model. They must keep independent edges under one-ink fill.
function pickupStep({ add, part, wire, block }) {
  const { well, tread, bumperTop: h } = C10
  const base = tread - 17
  const gap = 243
  part('Recessed step bumper')
  for (const s of [-1, 1]) {
    const plan = new T.Shape()
    plan.moveTo(5314, gap * s)
    plan.lineTo(5429, gap * s)
    plan.quadraticCurveTo(5497, gap * s, 5497, (gap + 74) * s)
    plan.lineTo(5497, 931 * s)
    plan.quadraticCurveTo(5497, 1014 * s, 5412, 1014 * s)
    plan.lineTo(5314, 1014 * s)
    plan.closePath()
    const g = new T.ExtrudeGeometry(plan, { depth: h - base, bevelEnabled: false, curveSegments: 12 })
    add('metal', g.rotateX(-Math.PI / 2).translate(0, base, 0))
    wire(
      'seam',
      plan.getPoints(12).map((p) => [p.x, h, p.y]),
      3
    )
  }
  part('Licence plate well')
  block('metal', 5353, base, 0, well - 5353, h - base, 2 * gap)
  block('well', well, tread, 0, 4, h - tread, 2 * gap)
  block('plate', well + 4, tread + 17, 0, 6, 153, 305, 6)
  block('tread', well - 3, base, 0, 5500 - well + 3, tread - base, 2 * gap, 3)
  // Inside edges of the two cheeks and bottom return. Keep these on
  // the actual opening, so the near cheek hides detail when appropriate.
  for (const s of [-1, 1]) {
    const z = s * (gap - 3)
    wire(
      'seam',
      [
        [well + 5, h, z],
        [well + 5, tread, z],
        [5487, tread, z]
      ],
      3
    )
  }
  for (const y of [h, tread])
    wire(
      'seam',
      [
        [well + 5, y, -gap],
        [well + 5, y, gap]
      ],
      3
    )
  for (const z of [-109, 109]) block('seam', well + 10, tread + 145, z, 4, 8, 11, 2)
}

// Ford C-Series cab. The screen and fascia wrap around the corners. The
// two wiper pivots, seals and channels sit on the same bowed surface.
export function fordCab(shop) {
  const { add, rod, wire, block, part } = shop
  const leftRight = [-1, 1]
  const stations = Array.from({ length: 33 }, (_, i) => i / 16 - 1)
  const oval = (role, x, y, z, rx, ry, rz) => {
    const g = new T.SphereGeometry(1, 32, 14)
    add(role, g.scale(rx, ry, rz).translate(x, y, z))
  }
  part('C Series split windscreen')
  const screen = (t, h, offset = 0) => [194 + 187 * h + 38 * t ** 4 - offset, 1674 + 679 * h, t * (1080 - 28 * h)]
  skin(
    add,
    'glass',
    stations.map((t) => [screen(t, 0), screen(t, 1)])
  )
  for (const h of [0, 1])
    wire(
      'black',
      stations.map((t) => screen(t, h, 2)),
      18
    )
  wire('black', [screen(0, 0, 2), screen(0, 1, 2)], 18)
  wire('metal', [screen(0, 0, 20), screen(0, 1, 20)], 5)
  for (const s of leftRight) {
    rod('paint', vec(269, 1647, s * 1087), vec(463, 2372, s * 1063), 45, 20)
    wire('seam', [screen(s, 0), screen(s, 1)], 19)
    // Twin arms run from the cowl up toward the middle of each pane.
    const foot = [149, 1544, 420 * s],
      knee = screen(0.36 * s, 0.41, 40)
    rod('metal', vec(187, 1544, 420 * s), vec(...foot), 27, 20)
    wire('metal', [foot, knee, screen(0.16 * s, 0.8, 30)], 10)
    wire('seam', [screen(0.51 * s, 0.13, 29), screen(0.16 * s, 0.8, 30)], 12)
    wire('panel', [screen(0.51 * s, 0.13, 41), screen(0.16 * s, 0.8, 42)], 5)
    wire('metal', [[129, 1544, 420 * s], screen(0.37 * s, 0.37, 49)], 6)
  }
  part('Roof visor and clearance lamps')
  // Steel peak with black piping around the projecting edge.
  const brim = (t, d) => [299 + 112 * t ** 6 + d, 2397 - 28 * t * t + 0.18 * d, t * 1131]
  skin(
    add,
    'paint',
    stations.map((t) => [brim(t, 0), brim(t, 258)])
  )
  skin(
    add,
    'seam',
    stations.map((t) => [brim(t, 0).map((v, i) => (i === 1 ? v - 34 : v)), brim(t, 0)])
  )
  wire(
    'black',
    stations.map((t) => brim(t, 0)),
    12
  )
  wire(
    'metal',
    stations.map((t) => brim(t, 7)),
    5
  )
  for (const s of leftRight)
    wire(
      'seam',
      [
        [409, 2369, s * 1131],
        [525, 2406, s * 1131],
        [884, 2433, s * 1126],
        [1650, 2433, s * 1125],
        [2000, 2385, s * 1122]
      ],
      9
    )
  for (const z of [-869, -274, 0, 274, 869]) {
    const y = 2467 - (z / 876) ** 2 * 10
    block('seam', 495, y - 28, z, 148, 32, 116, 15)
    oval('amber', 546, y, z, 70, 36, 49)
  }

  part('Pressed nose and cab fittings')
  const nose = [
    [109, 752],
    [105, 933],
    [95, 1107],
    [82, 1189],
    [78, 1399],
    [83, 1433],
    [85, 1452],
    [78, 1468],
    [85, 1516],
    [113, 1573],
    [144, 1610],
    [199, 1648],
    [261, 1663],
    [314, 1678]
  ]
  const face = (t, x, y) => [x + 99 * t ** 10, y, t * 1148]
  skin(
    add,
    'paint',
    stations.map((t) => nose.map(([x, y]) => face(t, x, y)))
  )
  wire(
    'seam',
    stations.map((t) => face(t, 81, 1451)),
    6
  )
  wire(
    'seam',
    stations.map((t) => face(t, 78, 1157)),
    5
  )
  // A wide, recessed grille, with two rows of dark ventilation slots.
  add('seam', new RoundedBoxGeometry(300, 360, 1926, 4, 140).scale(0.32, 1, 1).translate(106, 952, 0))
  add('black', new RoundedBoxGeometry(294, 306, 1860, 4, 129).scale(0.24, 1, 1).translate(81, 942, 0))
  for (const y of [866, 1007]) {
    for (let z = -796; z <= 796; z += 199) block('chassis', 39, y - 43, z, 29, 82, 156, 12)
    for (const z of [-839, 839]) rod('panel', vec(52, y, z), vec(31, y, z), 38, 22)
  }
  block('chassis', 26, 920, 0, 60, 36, 1840, 15)
  block('black', 17, 551, 0, 239, 231, 2384, 43)
  block('panel', 13, 729, 0, 201, 20, 2350, 9)
  block('metal', 5, 517, 0, 26, 157, 309, 9)
  block('rim', 0, 527, 0, 18, 133, 287, 7)
  for (const s of leftRight) {
    const z = s * 859
    // Chrome lamp bucket, recess and convex lens.
    rod('black', vec(145, 1301, z), vec(63, 1301, z), 126, 40)
    rod('metal', vec(65, 1301, z), vec(36, 1301, z), 114, 40)
    rod('seam', vec(39, 1301, z), vec(30, 1301, z), 96, 40)
    oval('lamp', 36, 1301, z, 28, 86, 86)
    add('rim', new T.TorusGeometry(105, 8, 8, 40).rotateY(Math.PI / 2).translate(29, 1301, z))
    block('seam', 126, 1378, 1152 * s, 220, 82, 25, 10)
    block('rim', 131, 1385, 1168 * s, 210, 69, 16, 7)
    block('amber', 141, 1392, 1178 * s, 126, 54, 10, 4)
    // Small turn signal pods on the two scuttle corners.
    rod('black', vec(211, 1614, 1051 * s), vec(209, 1692, 1051 * s), 35)
    oval('amber', 204, 1698, 1051 * s, 58, 68, 41)
    wire(
      'seam',
      [
        [197, 1660, 570 * s],
        [103, 1565, 570 * s],
        [90, 1506, 570 * s],
        [90, 1506, 825 * s],
        [111, 1561, 825 * s],
        [214, 1660, 825 * s]
      ],
      5
    )
  }
  part('Oval grille badge')
  oval('rim', 72, 1307, 0, 16, 51, 137)
  oval('badge', 61, 1307, 0, 14, 43, 127)
  // Fine raised lettering along the elliptical badge.
  for (const stroke of [
    [
      [-94, 16],
      [-77, 23],
      [-34, 23],
      [-23, 28]
    ],
    [
      [-53, 20],
      [-65, -9],
      [-79, -20],
      [-90, -18],
      [-94, -12]
    ],
    [
      [-82, 1],
      [-43, 1]
    ],
    [
      [-38, -13],
      [-32, 3],
      [-18, 7],
      [-11, 2],
      [-18, -11],
      [-29, -16],
      [-38, -13]
    ],
    [
      [-12, -10],
      [3, 6],
      [7, 4],
      [1, -12],
      [14, 4],
      [25, 5]
    ],
    [
      [69, 23],
      [51, -15],
      [61, -12]
    ],
    [
      [58, 5],
      [44, 5],
      [29, -6],
      [27, -13],
      [34, -17],
      [54, -8]
    ]
  ])
    wire(
      'rim',
      stroke.map(([z, y]) => [46 + (z / 110) ** 2 * 5, 1307 + y, z]),
      3.5
    )

  part('Fender returns and steps')
  for (const s of leftRight) {
    wheelLip(shop, {
      x: 1540,
      y: 615,
      rx: 679,
      ry: 769,
      exponent: 2,
      side: s,
      body: 1122,
      flare: 122,
      band: 71,
      black: true
    })
    block('black', 272, 551, 1137 * s, 512, 66, 184, 21)
    block('metal', 291, 609, 1152 * s, 486, 14, 131, 6)
    block('seam', 103, 1505, 1142 * s, 1992, 13, 20, 5)
  }
  part('Door mirrors')
  for (const s of leftRight) {
    // Bracketed rectangular mirrors hang outboard of the door glass.
    const z = s * 1390
    for (const y of [1604, 2290]) {
      const h = y === 1604 ? 1712 : 2282
      wire(
        'metal',
        [
          [650, y, s * 1141],
          [613, h, s * 1210],
          [563, h, z],
          [563, h, s * 1456]
        ],
        11
      )
      block('seam', 615, y - 22, s * 1156, 80, 55, 21, 9)
    }
    wire(
      'black',
      [
        [566, 1708, z],
        [532, 1774, z],
        [532, 2229, z],
        [566, 2286, z]
      ],
      13
    )
    block('black', 494, 1748, z, 97, 478, 221, 35)
    block('metal', 586, 1765, z, 14, 441, 191, 7)
    block('glass', 594, 1775, z, 10, 420, 173, 5)
    wire(
      'metal',
      [
        [435, 2340, s * 1085],
        [527, 2265, s * 1385],
        [509, 2133, s * 1431]
      ],
      8
    )
  }
}

// Both box studies use a continuous dark cap and a finer inset line.
// Keep the side channels outside the artwork rectangles.
export function freightRails(block, front, end, top, sill, halfWidth) {
  const span = end - front
  block('seam', front, top - 36, 0, span, 36, 2 * halfWidth, 8)
  for (const s of [-1, 1]) {
    const z = (halfWidth - 4) * s
    block('seam', front, top - 97, z, span, 13, 8)
    block('seam', front, sill + 103, z, span, 12, 8)
    for (const x of [front + 55, end - 68]) block('seam', x, sill + 103, z, 13, top - sill - 187, 8)
    for (const x of [front, end - 7]) block('seam', x, sill + 55, s * (halfWidth - 15), 7, top - sill - 76, 24)
  }
  for (const x of [front, end - 7]) {
    for (const y of [top - 97, sill + 103]) block('seam', x, y, 0, 7, 13, 2 * halfWidth - 132)
    for (const s of [-1, 1]) block('seam', x, sill + 103, s * (halfWidth - 70), 7, top - sill - 187, 13)
  }
}

// The C-Series body has shallow horizontal aluminium flutes. Make these
// part of the actual paint surface, so that wraps follow them and a flat
// projection can retain the large clear marking area of the printed page.
export function ribbedBox({ add, block }) {
  block('box', 2373, 1017, 0, 5332, 2485, 2524)
  const wall = [[1028, 0]]
  for (let y = 1180; y < 3430; y += 140) wall.push([y - 10, 0], [y - 2, 4], [y + 2, 4], [y + 10, 0])
  wall.push([3492, 0])
  for (const s of [-1, 1]) {
    skin(
      add,
      'box',
      [2381, 7700].map((x) => wall.map(([y, d]) => [x, y, s * (1268 + d)])),
      s < 0
    )
  }
  skin(
    add,
    'box',
    [-1268, 1268].map((z) => wall.map(([y, d]) => [2369 - d, y, z]))
  )
  for (const z of [-1258, 1258]) block('metal', 2356, 1055, z, 30, 2424, 45, 9)
  block('metal', 2357, 1055, 0, 13, 2424, 16, 5)
}
