// Photogrammetric measurements are unavailable. Wheel centres, panel lines,
// glazing and body proportions follow the G16/G17 and V06–15 illustrations.
// All profiles use millimetres, measured from front bumper and road.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { buildPickup, wheelLip, fordCab, freightRails, ribbedBox } from './period-bodywork.mjs'
import { bodyShop, vec, save } from './fleet-mesh.mjs'
const hands = [-1, 1]
const build = (id) => {
  const van = id === 'g16-van',
    pickup = id === 'g17-pickup',
    sedan = id === 'g17-sedan',
    rigid = id === 'g17-box',
    deck = id === 'v15-flatbed'
  const { add, block, profile, rod, part, finish } = bodyShop(
    id,
    deck ? '#ce222c' : id === 'v15-trailer' ? '#e3e7df' : undefined
  )
  const wire = (role, points, r = 5) => {
    for (let i = 1; i < points.length; i++) rod(role, vec(...points[i - 1]), vec(...points[i]), r, 8)
  }
  const sideWire = (points, z, r = 5, role = 'seam') =>
    wire(
      role,
      points.map(([x, y]) => [x, y, z]),
      r
    )
  const arch = (x, y, w, h, n = 24, p = 2) =>
    Array.from({ length: n + 1 }, (_, i) => {
      const a = (i * Math.PI) / n,
        c = Math.cos(a)
      return [x + w * Math.sign(c) * Math.abs(c) ** (2 / p), y + h * Math.max(0, Math.sin(a)) ** (2 / p)]
    })
  const wheels = (axles, r, track, depth = 195, duals = false) => {
    for (const x of axles) {
      part('Axle ' + x)
      rod('chassis', vec(x, r, -track), vec(x, r, track), r * 0.18)
      for (const s of hands) {
        const hub = (role, radius, z, d) => rod(role, vec(x, r, s * z), vec(x, r, s * (z + d)), radius, 48)
        const outside = track + depth / 2
        for (const at of duals && x > 2000 ? [track, track - depth - 32] : [track]) {
          hub('tyre', r, at - depth * 0.43, depth * 0.86)
          for (const sign of hands) {
            const ring = new T.TorusGeometry(r * 0.88, r * 0.12, 10, 48)
            add('tyre', ring.translate(x, r, s * (at + sign * depth * 0.368)))
          }
        }
        hub('rim', r * 0.555, outside - 33, 34)
        hub('panel', r * 0.495, outside, 4)
        hub('metal', r * 0.365, outside + 4, 9)
        hub('rim', r * 0.226, outside + 12, 12)
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4
          const lug = (role, dr, rr, off) => {
            const end = (t) => vec(x + r * dr * Math.cos(a), r + r * dr * Math.sin(a), s * (outside + off + t))
            rod(role, end(0), end(5), r * rr)
          }
          lug('black', 0.422, 0.052, 3)
          lug('rim', 0.288, 0.029, 12)
        }
      }
    }
  }
  // Sheet of glazing with its rubber surround. Four points on the end plane.
  const windowPane = (p, axis, role = 'glass') => {
    const centre = p.reduce((v, a) => v.add(vec(...a)), vec()).multiplyScalar(0.25)
    for (const [mat, f, off] of [
      ['seam', 1, 0],
      [role, 0.935, 6]
    ]) {
      const points = p.map((a) =>
        vec(...a)
          .lerp(centre, 1 - f)
          .addScaledVector(vec(...axis), off)
      )
      const g = new T.BufferGeometry().setFromPoints(points)
      const normal = points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0]))
      g.setIndex(normal.dot(vec(...axis)) > 0 ? [0, 1, 2, 0, 2, 3] : [2, 1, 0, 3, 2, 0])
      g.computeVertexNormals()
      add(mat, g)
    }
  }
  const windscreen = (x0, y0, x1, y1, z0, z1, sign = -1) => {
    windowPane(
      [
        [x0, y0, -z0],
        [x0, y0, z0],
        [x1, y1, z1],
        [x1, y1, -z1]
      ],
      [sign, 0, 0]
    )
  }
  const grille = (x, y, w, h, n, round = false) => {
    block('black', x, y, 0, 55, h, w, 10)
    for (let i = 1; i < n; i++) block('metal', x - 4, y + (h * i) / n, 0, 12, 11, w - 16)
    for (const s of hands) {
      const z = s * (w / 2 + 140)
      if (round) {
        rod('metal', vec(x + 32, y + h * 0.55, z), vec(x - 6, y + h * 0.55, z), 115, 32)
        rod('lamp', vec(x - 6, y + h * 0.55, z), vec(x - 9, y + h * 0.55, z), 92, 32)
      } else {
        block('rim', x, y + h * 0.29, z, 66, 142, 246, 12)
        block('lamp', x - 4, y + h * 0.29 + 10, z, 14, 122, 224)
      }
      block('amber', x, y - 35, z, 60, 45, 136, 6)
    }
  }
  const handle = (x, y, z) => {
    block('seam', x, y, z, 146, 31, 22, 8)
    block('metal', x + 6, y + 9, z * 1.01, 124, 17, 18, 5)
  }
  const mirror = (s, x, y, z, span = 130) => {
    const p = z * s,
      q = s * (z + span)
    wire(
      'metal',
      [
        [x, y, p],
        [x - 45, y + 22, q],
        [x - 10, y + 236, q]
      ],
      9
    )
    wire(
      'rim',
      [
        [x - 15, y + 341, p],
        [x - 45, y + 216, q]
      ],
      6
    )
    block('rim', x - 82, y + 128, q, 48, 216, 120, 18)
    block('glass', x - 32, y + 139, q, 6, 190, 102)
  }

  if (van) {
    // G16, right elevation. 800 units nose to tail, wheel centres 91 and
    // 637 units back, and 306 units to the crown of the roof.
    const x1 = 590,
      x2 = 4120,
      r = 370
    wheels([x1, x2], r, 701, 208)
    part('Frame and sills')
    block('chassis', 340, 386, 0, 4490, 215, 1240)
    for (const x of [x1, x2]) profile('tyre', arch(x, 388, 455, 445), 0, 1590)
    part('Panel body')
    const shell = [
      [68, 560],
      [68, 1006],
      [95, 1116, 266, 1208],
      [735, 1319],
      [1305, 1858],
      [1323, 1902],
      [1400, 1955, 1975, 1961],
      [3860, 1982, 4730, 1932],
      [4900, 1922, 4923, 1854],
      [5077, 1250],
      [5082, 503],
      [5010, 419],
      [4590, 394],
      ...arch(x2, 420, 424, 361, 24, 2.75),
      [1086, 388],
      ...arch(x1, 410, 440, 372, 24, 2.55)
    ]
    // At the waist the shell is about 288 drawing units wide. At the
    // gutter it is 258. The rear is also raked in the side elevation.
    const widthAt = (y) => 872 - Math.min(640, Math.max(0, y - 1245)) * 0.156
    const sideZ = (point, s, clearance = 0) => [point[0], point[1], s * (widthAt(point[1]) + clearance)]
    // Split the triangulated body exactly at the beltline before leaning
    // the upper panels in. Otherwise long diagonals cut through the doors.
    const taper = (g, roof = false) => {
      const pos = g.getAttribute('position')
      const coords = []
      const face = (points) => {
        for (let j = 2; j < points.length; j++) {
          for (const { x, y, z } of [points[0], points[j - 1], points[j]]) {
            // G16 has a shallow crown and rolled upper corners.
            const t = Math.abs(z) / 896
            const roll = roof ? Math.max(0, y - 1865) * (0.19 * t * t + 0.36 * t ** 16) : 0
            coords.push(x, y - roll, (z * widthAt(y)) / 896)
          }
        }
      }
      const split = (points, axis, cut) => {
        if (points.every((p) => p[axis] >= cut) || points.every((p) => p[axis] <= cut)) return [points]
        return hands.map((sign) => {
          const clipped = []
          for (const [j, p] of points.entries()) {
            const q = points[(j + 1) % points.length]
            const a = p[axis] - cut,
              b = q[axis] - cut
            if (sign * a >= 0) clipped.push(p)
            if (a * b < 0) clipped.push(p.clone().lerp(q, a / (a - b)))
          }
          return clipped
        })
      }
      for (let i = 0; i < pos.count; i += 3) {
        const triangle = [0, 1, 2].map((j) => vec().fromBufferAttribute(pos, i + j))
        const belt = split(triangle, 'y', 1245)
        for (const poly of belt) {
          if (!roof || poly.every((p) => p.y <= 1865)) face(poly)
          else
            for (const section of split(poly, 'y', 1865)) {
              if (section.every((p) => p.y <= 1865)) {
                face(section)
                continue
              }
              let parts = [section]
              for (const z of [-860, -816, -720, -540, -300, 0, 300, 540, 720, 816, 860])
                parts = parts.flatMap((part) => split(part, 'z', z))
              parts.forEach(face)
            }
        }
      }
      g.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
      g.deleteAttribute('normal')
      g.computeVertexNormals()
    }
    profile('paint', shell, 0, 1792, 24, (g) => taper(g, true))
    block('metal', 0, 377, 0, 154, 169, 1774, 45)
    block('metal', 5036, 386, 0, 144, 157, 1850, 38)
    grille(24, 716, 1190, 363, 6, true)
    windscreen(716, 1333, 1270, 1857, 787, 739)

    // Use the G16 rear elevation as the coordinate system. Depth follows
    // the same break at the belt line as the side profile. Widths of the
    // left and right leaves differ slightly in the original artwork.
    const rearX = (y) => 5111 - Math.max(0, y - 1247) * 0.254
    const px = (u) => (259 - u) * 6.04
    const py = (v) => (426 - v) * 6.04
    const rearPanel = (role, u, v, w, h, r, offset, depth = 8) => {
      const y = py(v + h / 2)
      const pane = new RoundedBoxGeometry(depth, h * 6.04, w * 6.04, 4, Math.min(depth / 2, r * 6.04))
      // The broad radius is in the face of the panel, not its thickness.
      if (r * 6.04 > depth / 2) {
        const thick = r * 12.08 + 1
        const frame = new RoundedBoxGeometry(thick, h * 6.04, w * 6.04, 5, r * 6.04)
        pane.copy(frame.scale(depth / thick, 1, 1))
        frame.dispose()
      }
      if (y > 1247) pane.applyMatrix4(new T.Matrix4().makeShear(0, 0, -0.254, 0, 0, 0))
      add(role, pane.translate(rearX(y) + offset - depth / 2, y, px(u + w / 2)))
    }
    for (const [u, end, glassX, glassY] of [
      [149, 261, 171, 138],
      [263, 369, 284, 139]
    ]) {
      part(u === 149 ? 'Left rear door' : 'Right rear door')
      const lo = py(320),
        hi = py(123)
      profile(
        'paint',
        [
          [5076, lo],
          [5111, lo],
          [5111, 1247],
          [rearX(hi), hi],
          [rearX(hi) - 30, hi],
          [5076, 1247]
        ],
        px((u + end) / 2),
        Math.abs(px(u) - px(end))
      )
      for (const edge of [u, end]) {
        if (edge === 263) continue
        wire(
          'seam',
          [lo, 1247, hi].map((y) => [rearX(y) + 3, y, px(edge)]),
          edge === 261 ? 6 : 5
        )
      }
      rearPanel('seam', glassX - 3, glassY - 3, 72, 71, 9, 10, 14)
      rearPanel('paint', glassX - 2, glassY - 2, 70, 69, 8, 12)
      rearPanel('glass', glassX, glassY, 66, 65, 7, 16)
    }
    part('Rear pillars and rails')
    for (const [v, span] of [
      [122, 1563],
      [220, 1760],
      [322, 1759]
    ]) {
      const y = py(v),
        x = rearX(y)
      block('paint', x - 43, y - 16, 0, 57, 33, span, 10)
      for (const s of hands) rod('seam', vec(x + 14, y + s * 16, -span / 2), vec(x + 14, y + s * 16, span / 2), 4)
    }
    for (const u of [122.5, 378.5]) {
      rearPanel('seam', u, 238, 18, 51, 4.4, 6, 20)
      rearPanel('red', u + 1.5, 240, 15, 47, 3.4, 12, 16)
      rearPanel('lamp', u + 2.3, 270, 13.4, 4.5, 0.7, 14)
    }
    rearPanel('seam', 165, 284, 50, 25, 1.6, 3)
    rearPanel('paint', 166, 285, 48, 23, 1, 5)
    rearPanel('seam', 271, 235, 19, 5.3, 2, 11, 14)
    rearPanel('metal', 272, 236, 17, 2.2, 1, 16)
    rod('metal', vec(5112, 1119, -155), vec(5120, 1119, -155), 8)
    part('Sliding door, cab and trim')
    for (const s of hands) {
      const z = s * 874
      const panelLine = (points, r = 5) => {
        const path = []
        for (const [i, p] of points.entries()) {
          const q = points[i - 1]
          if (q && (q[1] - 1245) * (p[1] - 1245) < 0)
            path.push(sideZ([p[0] + ((q[0] - p[0]) * (1245 - p[1])) / (q[1] - p[1]), 1245], s, 3))
          path.push(sideZ(p, s, 3))
        }
        wire('seam', path, r)
      }
      // The triangular vent has its own vertical channel. All three
      // (metal, gasket and glass) follow the slope of the door.
      const aperture = [
        [1080, 1306],
        [1080, 1281, 1115, 1281],
        [1887, 1281],
        [1910, 1281, 1910, 1312],
        [1910, 1758],
        [1910, 1798, 1870, 1798],
        [1463, 1798],
        [1428, 1798, 1409, 1774],
        [1096, 1354],
        [1080, 1329, 1080, 1306]
      ]
      for (const [role, z, f] of [
        ['seam', 902, 1],
        ['glass', 913, 0.94]
      ]) {
        profile(
          role,
          aperture.map((a) => a.map((v, i) => (i % 2 ? 1539 + (v - 1539) * f : 1496 + (v - 1496) * f))),
          s * z,
          12,
          0,
          taper
        )
      }
      const divider = [
        [1361, 1296],
        [1361, 1692]
      ]
      wire(
        'seam',
        divider.map((p) => sideZ(p, s, 26)),
        14
      )
      wire(
        'metal',
        divider.map((p) => sideZ(p, s, 38)),
        5
      )
      // The lower door edge turns up to meet the front wheel opening.
      // Only the right side has the sliding cargo door and track.
      panelLine(
        [
          [957, 1232],
          [1003, 1305],
          [1352, 1818],
          [1385, 1846],
          [1959, 1846],
          [1959, 425],
          [1945, 402],
          [1115, 402],
          [1076, 487],
          [991, 667],
          [963, 821],
          [944, 1115],
          [957, 1232]
        ],
        7
      )
      if (s < 0) {
        panelLine(
          [
            [1997, 1846],
            [3347, 1846],
            [3347, 426],
            [3331, 404],
            [2016, 404],
            [1997, 424],
            [1997, 1846]
          ],
          7
        )
        block('seam', 3350, 1180, s * 877, 1633, 44, 12, 5)
        block('paint', 3348, 1186, s * 885, 1639, 34, 20, 8)
        handle(2058, 1102, z)
      }
      for (const y of [1217, 1252])
        panelLine(
          [
            [298, y - 52],
            [950, y],
            [5056, y + 9]
          ],
          5
        )
      // Gutter wraps the roof edge. The fenders stand proud of the skin.
      panelLine(
        [
          [1283, 1853],
          [1340, 1865],
          [4870, 1865],
          [4945, 1851]
        ],
        11
      )
      panelLine(
        [
          [149, 594],
          [167, 614],
          [286, 651]
        ],
        6
      )
      panelLine(
        [
          [1033, 591],
          [3679, 591]
        ],
        6
      )
      panelLine(
        [
          [4566, 591],
          [5078, 591]
        ],
        6
      )
      panelLine(
        [
          [1081, 1250],
          [949, 1277],
          [709, 1298],
          [282, 1199]
        ],
        6
      )
      for (const [x, rx, ry, e] of [
        [x1, 439, 363, 2.55],
        [x2, 423, 356, 2.75]
      ]) {
        wheelLip({ add, arch, wire }, { x, y: 415, rx, ry, exponent: e, side: s, body: 872, flare: 56, band: 58 })
      }
      handle(1723, 1102, z)
      for (const x of [176, 4820]) block(x < 500 ? 'amber' : 'red', x, 943, z, 155, 47, 12, 6)
    }
    part('Door mirrors')
    for (const s of hands) {
      mirror(s, 1310, 1053, 871, 129)
    }
  }
  if (pickup) buildPickup({ add, part, block, profile, rod, wire, wheels, windscreen, handle, arch })
  if (sedan) {
    const r = 339,
      front = 865,
      back = 3900
    wheels([front, back], r, 827, 207)
    part('Underbody')
    block('chassis', 105, 419, 0, 5200, 215, 1490)
    for (const x of [front, back]) profile('tyre', arch(x, r, 502, r + 154), 0, 1710)
    part('Body')
    const fender = (x) => arch(x, 393, 458, 414, 26, 2.05)
    const profileLine = [
      [110, 432],
      [110, 915],
      [127, 971, 201, 977],
      [1513, 1020],
      [4078, 1049],
      [5250, 965],
      [5351, 936, 5351, 882],
      [5351, 421],
      ...fender(back),
      [3330, 359],
      [1478, 359],
      ...fender(front)
    ]
    profile('paint', profileLine, 0, 1926, 28)
    part('Trunk lid and rear fascia')
    block('paint', 5315, 508, 0, 53, 367, 1952, 16)
    for (const s of hands) {
      block('seam', 5366, 576, s * 576, 10, 179, 598, 4)
      for (let n = 0; n < 3; n++) block('red', 5375, 586, s * (389 + n * 187), 9, 159, 171, 4)
      wire(
        'seam',
        [
          [5310, 979, 914 * s],
          [4160, 1069, 844 * s],
          [3961, 1054, 844 * s]
        ],
        4
      )
    }
    block('seam', 5365, 562, 0, 16, 174, 483, 6)
    block('metal', 5380, 574, 0, 8, 145, 431)
    part('Front and bumpers')
    block('metal', 0, 349, 0, 178, 155, 2010, 26)
    block('metal', 5275, 353, 0, 205, 164, 2016, 22)
    block('black', 5470, 399, 0, 10, 24, 1960)
    grille(54, 573, 1310, 263, 6)
    part('Roof and glazing')
    const roof = [
      [1494, 992],
      [2050, 1423],
      [2214, 1450, 3430, 1431],
      [3577, 1427, 3636, 1376],
      [4243, 1013]
    ]
    const roofShape = new T.Shape()
    roofShape.moveTo(...roof[0])
    for (const a of roof.slice(1)) a.length === 2 ? roofShape.lineTo(...a) : roofShape.quadraticCurveTo(...a)
    const cabin = new T.ExtrudeGeometry(roofShape, {
      depth: 1800,
      bevelSize: 15,
      bevelThickness: 15,
      bevelSegments: 3,
      curveSegments: 10
    })
    const wide = (y) => 955 - 0.294 * (y - 1000)
    const position = cabin.attributes.position
    for (let i = 0; i < position.count; i++) position.setZ(i, ((position.getZ(i) - 900) * wide(position.getY(i))) / 915)
    cabin.computeVertexNormals()
    add('vinyl', cabin)
    windscreen(1482, 1035, 1955, 1405, 891, 794)
    windscreen(4243, 1041, 3722, 1376, 796, 738, 1)
    part('Doors, handles and brightwork')
    for (const s of hands) {
      const z = s * 994
      const light = (a, b, c, d) =>
        windowPane(
          [a, b, c, d].map(([x, y]) => [x, y, (wide(y) + 7) * s]),
          [0, 0, s]
        )
      light([1615, 1035], [2552, 1035], [2565, 1389], [2102, 1389])
      light([2611, 1035], [3608, 1035], [3503, 1389], [2626, 1389])
      wire(
        'seam',
        [
          [3330, 1035, 957 * s],
          [3325, 1388, 857 * s]
        ],
        10
      )
      sideWire(
        [
          [1532, 1005],
          [1464, 866],
          [1490, 368],
          [3346, 368],
          [3396, 691],
          [3626, 977]
        ],
        z,
        5
      )
      sideWire(
        [
          [2554, 1017],
          [2517, 882],
          [2517, 359]
        ],
        z
      )
      handle(2274, 913, z)
      handle(3296, 908, z)
      rod('metal', vec(1606, 996, z), vec(1610, 1081, 1109 * s), 16)
      rod('rim', vec(1571, 1099, 1114 * s), vec(1614, 1099, 1114 * s), 83, 28)
      rod('glass', vec(1614, 1099, 1114 * s), vec(1618, 1099, 1114 * s), 71, 28)
      for (const x of [front, back]) sideWire(arch(x, 408, 474, 445, 26, 2.05), z, 5)
      sideWire(
        [
          [173, 859],
          [5298, 829]
        ],
        z,
        7
      )
      sideWire(
        [
          [173, 848],
          [5298, 818]
        ],
        z,
        3
      )
      block('amber', 172, 714, z, 159, 34, 14)
      block('red', 5218, 538, z, 95, 232, 16, 7)
    }
  }
  if (rigid) {
    // A short forward-control cab with a step below the windscreen, a
    // quarter light behind the door and the steering wheel under the seat.
    wheels([1540, 5540], 549, 1010, 275, true)
    part('Frame and tanks')
    // The spare carrier is visible between the rear duals in G17.
    block('chassis', 170, 825, 0, 7582, 189, 1470)
    block('chassis', 2325, 876, 0, 5427, 143, 2490)
    for (const s of hands) {
      block('metal', 2390, 531, 890 * s, 1102, 452, 496, 130)
      for (const x of [2536, 3337]) block('chassis', x, 519, 918 * s, 29, 478, 488, 13)
      for (const x of [2250, 6200, 7566])
        block('black', x, x === 6200 ? 268 : 470, s * 940, 34, x === 6200 ? 704 : 492, 577)
      block('chassis', 7486, 460, s * 266, 42, 453, 46)
    }
    block('chassis', 7486, 460, 0, 42, 51, 565)
    part('Cab')
    // At the scale of the 1.10 m tyres, the windscreen foot is about
    // 280 mm from the front bumper. Its pillars continue up to the visor.
    const cab = [
      [144, 585],
      [144, 1506],
      [150, 1624, 284, 1670],
      [469, 2338],
      [486, 2437, 659, 2462],
      [1235, 2539, 1812, 2465],
      [2031, 2454, 2051, 2318],
      [2103, 1970],
      [2180, 1895, 2180, 1780],
      [2180, 1660],
      [2292, 1482],
      [2292, 682],
      ...arch(1540, 615, 686, 781, 36),
      [786, 585]
    ]
    profile('paint', cab, 0, 2244, 29)
    profile('tyre', arch(1540, 549, 684, 857), 0, 2168)
    fordCab({ add, rod, wire, block, part, arch })
    part('Cab doors and quarter lights')
    for (const s of hands) {
      const z = s * 1154
      const daylight = [
        [575, 1694],
        [575, 2249],
        [575, 2311, 651, 2311],
        [1276, 2311],
        [1352, 2311, 1352, 2240],
        [1352, 1958],
        [1352, 1908, 1302, 1908],
        [894, 1908],
        [833, 1908, 755, 1764],
        [706, 1694, 662, 1694]
      ]
      const quarter = [
        [1513, 1956],
        [1513, 2244],
        [1513, 2311, 1581, 2311],
        [1762, 2311],
        [1823, 2311, 1834, 2245],
        [1885, 1967],
        [1892, 1906, 1823, 1906],
        [1568, 1906],
        [1513, 1906, 1513, 1956]
      ]
      for (const pane of [daylight, quarter]) {
        profile('seam', pane, z, 14)
        const cx = pane === daylight ? 964 : 1695
        const inner = pane.map((p) =>
          p.map((v, i) => (i % 2 ? 2100 + (v - 2100) * 0.92 : cx + (v - cx) * (pane === daylight ? 0.954 : 0.91)))
        )
        profile('glass', inner, s * 1164, 9)
      }
      sideWire(
        [
          [481, 646],
          [481, 2298],
          [519, 2378],
          [1372, 2378],
          [1429, 2328],
          [1429, 1422]
        ],
        z,
        8
      )

      sideWire(
        [
          [351, 1638],
          [2182, 1638]
        ],
        z
      )
      sideWire(
        [
          [138, 1501],
          [2238, 1501]
        ],
        z
      )
      sideWire(
        [
          [157, 856],
          [842, 856]
        ],
        z
      )
      sideWire(
        [
          [821, 1859],
          [821, 2306]
        ],
        s * 1173,
        14
      )
      handle(1235, 1790, z)
    }
    part('Van body')
    freightRails(block, 2353, 7740, 3536, 1005, 1305)
    ribbedBox({ add, block })
    for (const y of [1005, 3465]) block('metal', 2354, y, 0, 5385, 43, 2598)
    for (const s of hands) {
      for (const x of [2353, 7666]) block('rim', x, 1022, s * 1250, 74, 2478, 88)
      for (const x of [2442, 7570]) {
        block('seam', x, 3389, s * 1278, 97, 52, 28, 11)
        block('amber', x + 7, 3396, s * 1293, 83, 38, 13, 5)
      }
      for (let i = 0; i < 15; i++) block(i % 2 ? 'rim' : 'red', 2455 + 344 * i, 1013, s * 1300, 325, 28, 9, 3)
      block('red', 7704, 918, s * 1053, 48, 63, 114)
      part(s === 1 ? 'Left rear door' : 'Right rear door')
      block('seam', 7704, 1125, s * 611, 10, 2354, 1223)
      block('box', 7710, 1136, s * 611, 19, 2332, 1199, 6)
      for (const y of [1310, 2225, 3206]) block('metal', 7728, y, s * 1200, 17, 37, 145, 5)
      part('Van body')
    }
  }
  if (id === 'v15-trailer') {
    // V15's detached van body is drawn considerably shorter than the
    // motorway rig on G16. The tandem and the caster match the flatbed.
    wheels([5865, 6999], 515, 1020, 265, true)
    part('Enclosed body')
    block('paint', 0, 1294, 0, 7740, 2816, 2490, 9)
    block('chassis', 0, 1198, 0, 7740, 104, 2486)
    block('chassis', 4997, 824, 0, 2456, 406, 1562)
    block('seam', 7738, 1302, 0, 2, 2802, 18)
    for (const s of hands) {
      for (const y of [1321, 4073]) block('seam', 27, y, 1247 * s, 7682, 12, 5)
      for (const x of [28, 7702]) block('seam', x, 1321, 1247 * s, 10, 2755, 5)
      block('chassis', 1855, 206, 884 * s, 126, 1001, 132)
      rod('chassis', vec(1908, 632, 884 * s), vec(2484, 1206, 884 * s), 31)
      rod('tyre', vec(1919, 183, 744 * s), vec(1919, 183, 1011 * s), 183, 36)
      block('chassis', 7529, 655, s * 1044, 39, 569, 427)
      block('chassis', 7740 - 33, 857, s * 1212, 33, 431, 50)
      for (let j = 0; j < 5; j++) block('rim', 7739, 1512, s * (112 + 230 * j), 1, 494, 107)
      for (let j = 0; j < 3; j++) block('panel', 7706, 1660 + j * 1007, s * 1188, 34, 81, 97)
    }
  }
  if (deck) {
    wheels([5865, 6999], 515, 1020, 265, true)
    part('Flat deck')
    block('paint', 0, 1068, 0, 7740, 216, 2490, 8)
    for (const s of hands) {
      profile(
        'paint',
        [
          [0, 1034],
          [1470, 1034],
          [1580, 1034, 1580, 761],
          [5300, 761],
          [5505, 1040],
          [7688, 1040],
          [7688, 764],
          [7740, 764],
          [7740, 1250],
          [0, 1250]
        ],
        s * 1223,
        64
      )
      block('chassis', 1477, 711, 701 * s, 6095, 391, 156)
      block('chassis', 1980, 219, 884 * s, 121, 689, 125)
      rod('tyre', vec(2040, 186, 744 * s), vec(2040, 186, 1011 * s), 186, 36)
      block('chassis', 7584, 256, s * 1019, 43, 658, 441)
      block('red', 7739, 1084, s * 1100, 1, 96, 165)
    }
  }
  return finish()
}

for (const id of ['g16-van', 'g17-pickup', 'g17-sedan', 'g17-box', 'v15-flatbed', 'v15-trailer']) {
  const eye = id === 'g17-pickup' || id === 'g17-sedan' ? [6, 1.6, 5] : [-4, 2.1, -8]
  await save(id, build(id), eye)
}
