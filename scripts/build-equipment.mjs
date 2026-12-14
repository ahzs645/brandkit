// Companion Vehicle Manual, V16–17. Estimated millimetres from the nose
// and the road. Dimensions behind the illustrated faces are interpretive.
import * as T from 'three'
import { bodyShop, vec, save } from './fleet-mesh.mjs'

const yellow = '#f9d70a'
const equipment = (id) => {
  const { add, block, rod, profile, part, finish } = bodyShop(id, yellow)
  const both = [-1, 1]
  const bar = (role, a, b, r) => rod(role, vec(...a), vec(...b), r, 16)
  const link = (p, q, z, w, d, role = 'paint') => {
    const [x, y] = p,
      [u, v] = q
    const a = Math.atan2(v - y, u - x)
    add(role, new T.BoxGeometry(Math.hypot(u - x, v - y), w, d).rotateZ(a).translate((x + u) / 2, (y + v) / 2, z))
    for (const [x, y] of [p, q]) {
      bar(role, [x, y, z - d / 2], [x, y, z + d / 2], w / 2)
      bar('metal', [x, y, z - d / 2 - 9], [x, y, z + d / 2 + 9], w * 0.18)
    }
  }
  const ram = ([x, y], [u, v], z, r = 50) => {
    bar('metal', [x, y, z], [u, v, z], r * 0.59)
    bar('paint', [x, y, z], [x + (u - x) * 0.61, y + (v - y) * 0.61, z], r)
  }
  const tyres = (xs, r, t, d) => {
    for (const x of xs) {
      part('Axle ' + x)
      bar('chassis', [x, r, -t], [x, r, t], r * 0.21)
      for (const sign of both) {
        const hub = (role, size, from, to) => rod(role, vec(x, r, from * sign), vec(x, r, to * sign), size, 48)
        const e = t + d / 2
        hub('tyre', r, e - d + 18, e - 18)
        for (let i = 0; i < 36; i++) {
          const a = (Math.PI * i) / 18
          add(
            'black',
            new T.BoxGeometry(0.092 * r, r * 0.044, d * 0.95)
              .rotateZ(a)
              .translate(x - r * 0.979 * Math.sin(a), r + r * 0.979 * Math.cos(a), sign * t)
          )
        }
        hub('paint', r * 0.58, e - 29, e)
        hub('chassis', r * 0.496, e, e + 4)
        hub('paint', r * 0.367, e + 4, e + 9)
        hub('metal', r * 0.19, e + 9, e + 32)
        for (let j = 0; j < 8; j++) {
          const a = (Math.PI * j) / 4
          bar(
            'chassis',
            [x + r * 0.29 * Math.cos(a), r + r * 0.29 * Math.sin(a), sign * (e + 8)],
            [x + r * 0.29 * Math.cos(a), r + r * 0.29 * Math.sin(a), sign * (e + 18)],
            0.038 * r
          )
        }
      }
    }
  }
  const exhaust = (x, y, z, h) => {
    bar('panel', [x, y, z], [x, y + h, z], 46)
    bar('metal', [x, y + 62, z], [x, y + h * 0.61, z], 104)
    bar('panel', [x, y + h - 12, z], [x - 60, y + h + 78, z], 46)
  }
  const seat = (x, y) => {
    block('chassis', x, y, 0, 533, 64, 508, 22)
    profile(
      'black',
      [
        [x + 423, y],
        [x + 553, y],
        [x + 659, y + 512],
        [x + 560, y + 530]
      ],
      0,
      482,
      18
    )
    for (const s of both) {
      bar('chassis', [x - 180, y - 50, s * 258], [x - 306, y + 416, s * 259], 13)
      bar('black', [x - 306, y + 399, s * 259], [x - 326, y + 472, s * 260], 27)
    }
  }
  if (id === 'v17-compressor') {
    tyres([2590], 373, 727, 215)
    part('Drawbar and jack')
    block('paint', 0, 393, 0, 1086, 102, 106, 24)
    for (const s of both) bar('paint', [668, 441, 0], [1505, 385, s * 587], 64)
    block('paint', 768, 312, 0, 3130, 152, 1308, 20)
    bar('metal', [411, 140, 0], [411, 562, 0], 28)
    bar('tyre', [394, 127, -49], [394, 127, 49], 127)
    bar('paint', [390, 143, 62], [411, 334, 62], 21)
    part('Compressor housing')
    block('paint', 1256, 469, 0, 2704, 1072, 1360, 80)
    block('paint', 1697, 746, 0, 1760, 710, 1408, 20)
    for (const s of both) {
      block('paint', 1629, 444, s * 687, 1882, 335, 46, 16)
      for (let i = 0; i < 10; i++) block('panel', 3532, 664 + i * 68, s * 681, 303, 18, 13)
      for (let i = 0; i < 20; i++) {
        const a = -1.36 + (2.72 * i) / 19
        add(
          'paint',
          new T.BoxGeometry(89, 69, 306).rotateZ(-a).translate(2590 + 469 * Math.sin(a), 373 + 469 * Math.cos(a), s * 735)
        )
      }
    }
    for (let i = 0; i < 12; i++) block('panel', 1250, 634 + i * 60, 0, 18, 18, 995)
  }
  if (id === 'v17-grader') {
    tyres([620, 5680, 7200], 622, 984, 405)
    part('Power unit')
    block('chassis', 3520, 450, 0, 3897, 775, 1390, 72)
    block('paint', 5106, 1004, 0, 2523, 1295, 1630, 103)
    block('paint', 4263, 1185, 0, 1418, 977, 1516, 43)
    for (const s of both) {
      block('paint', 6076, 1432, 836 * s, 1171, 615, 60, 25)
      for (let i = 0; i < 11; i++) block('panel', 6130 + i * 99, 1513, 872 * s, 26, 398, 22)
    }
    block('paint', 3443, 666, 0, 1721, 664, 1548, 56)
    block('paint', 3291, 906, 0, 671, 1206, 1175, 24)
    seat(3700, 1335)
    exhaust(6680, 2285, 476, 480)
    bar('paint', [7030, 2285, 175], [7030, 2518, 175], 63)
    bar('paint', [7030, 2486, 175], [7030, 2540, 175], 109)
    part('Gooseneck and mouldboard')
    profile(
      'paint',
      [
        [3470, 663],
        [3155, 663],
        [1773, 1877, 846, 1659],
        [451, 1578],
        [366, 1770],
        [1562, 2461, 3564, 1623]
      ],
      0,
      564
    )
    block('chassis', 403, 610, 0, 390, 1215, 456, 27)
    for (const s of both) {
      ram([3690, 2154], [829, 1878], s * 310, 44)
      ram([2210, 1777], [2355, 617], s * 367, 71)
      link([592, 1207], [2355, 582], s * 292, 122, 121)
    }
    const blade = new T.BoxGeometry(126, 562, 3580)
    const p = blade.attributes.position
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) - p.getY(i) * 0.23)
    blade.computeVertexNormals()
    add('metal', blade.rotateY(0.395).translate(2310, 398, 0))
    block('paint', 1972, 513, 0, 652, 210, 1255, 26)
    block('paint', 0, 577, 0, 328, 412, 733, 27)
  }
  if (id === 'v17-crawler') {
    part('Crawler tracks')
    for (const s of both) {
      const t = s * 937
      block('tyre', 236, 20, t, 3776, 1010, 528, 92)
      for (const x of [641, 3610]) bar('chassis', [x, 543, t - 278], [x, 543, t + 278], 431)
      for (let i = 0; i < 8; i++) {
        const x = 994 + i * 331
        bar('metal', [x, 261, t - 277], [x, 261, t + 277], 143)
        bar('panel', [x, 261, t - 284], [x, 261, t + 284], 119)
      }
      for (let i = 0; i < 26; i++) for (const y of [22, 1027]) block('chassis', 221 + i * 146, y - 22, t, 107, 44, 563)
      for (const x of [205, 3954]) for (let i = 0; i < 7; i++) block('chassis', x, 62 + i * 136, t, 61, 89, 567)
    }
    part('Radiator and engine')
    block('chassis', 329, 824, 0, 3931, 673, 1418, 68)
    block('paint', 0, 662, 0, 2303, 1407, 1434, 84)
    block('paint', 891, 1037, 0, 3245, 392, 1662, 29)
    block('paint', 3284, 1361, 0, 775, 514, 1509, 25)
    block('paint', 4286, 658, 0, 434, 1011, 1440, 52)
    block('paint', 3899, 691, 0, 557, 550, 1173, 14)
    block('panel', 8, 768, 0, 80, 433, 905, 15)
    for (let j = 0; j < 16; j++) block('metal', 6, 789, j * 53 - 395, 19, 378, 9)
    for (const s of both) {
      block('paint', 344, 1374, s * 723, 1911, 462, 48, 26)
      block('paint', 2095, 1101, s * 909, 2010, 68, 429, 16)
      block('metal', 2262, 1491, s * 464, 307, 389, 201, 16)
      bar('paint', [2503, 1879, 464 * s], [2503, 2192, 464 * s], 35)
    }
    exhaust(1790, 2042, 106, 651)
    seat(3095, 1882)
  }
  if (id === 'v16-backhoe') {
    tyres([3110], 581, 955, 363)
    tyres([5710], 792, 1015, 521)
    part('Frame')
    block('chassis', 2231, 647, 0, 4298, 571, 1278, 58)
    profile(
      'paint',
      [
        [2252, 1111],
        [2252, 2012],
        [2785, 2146],
        [4140, 2233],
        [6206, 2123],
        [6503, 1307],
        [6100, 1749],
        [5380, 1749],
        [4686, 808],
        [3661, 808],
        [3498, 1397, 2735, 1234],
        [2670, 975]
      ],
      0,
      1471,
      25
    )
    exhaust(3160, 2211, 172, 1317)
    for (let i = 0; i < 11; i++) block('chassis', 2235, 1430 + i * 50, 0, 38, 23, 1039)
    part('Cab')
    profile(
      'paint',
      [
        [3744, 2095],
        [4088, 3316],
        [4531, 3435],
        [5861, 3301],
        [6179, 1770],
        [5865, 1851],
        [5407, 1851],
        [4870, 1241],
        [4118, 1241],
        [4242, 2066]
      ],
      0,
      1650,
      25
    )
    for (const s of both) {
      const pane = (points) => {
        profile('seam', points, s * 831, 15, 11 / 2)
        profile('glass', points, s * 844, 10)
      }
      pane([
        [3803, 2196],
        [4152, 3238],
        [4462, 3306],
        [4267, 2196]
      ])
      pane([
        [4372, 2150],
        [4567, 3293],
        [5144, 3249],
        [5198, 2085]
      ])
      pane([
        [5292, 2098],
        [5242, 3252],
        [5785, 3195],
        [5978, 2024]
      ])
      block('black', 4425, 1961, s * 835, 126, 41, 33, 8)
      link([3741, 2195], [4097, 3291], s * 771, 75, 93)
    }
    link([3762, 2204], [4088, 3263], 0, 70, 1470, 'glass')
    link([5988, 2045], [5766, 3221], 0, 112, 1463, 'glass')
    part('Front loader')
    for (const s of both) {
      const z = 848 * s
      link([1129, 1027], [2582, 1704], z, 222, 185)
      link([2582, 1704], [4169, 1929], z, 221, 185)
      link([2356, 1629], [2268, 2271], z, 145, 155)
      link([1160, 1551], [2221, 2278], z, 104, 92)
      ram([2400, 1679], [3999, 992], z, 71)
      ram([2103, 2112], [2496, 1662], z + 100 * s, 62)
    }
    profile(
      'metal',
      [
        [0, 920],
        [182, 1115],
        [763, 1413],
        [742, 1846],
        [998, 1846],
        [1455, 1165],
        [1400, 907],
        [1177, 716],
        [147, 825]
      ],
      0,
      2187
    )
    for (const s of both) link([112, 916], [794, 1416], 1094 * s, 71, 40, 'chassis')
    part('Folded excavator')
    link([6292, 1024], [6620, 839], 0, 289, 594)
    link([6610, 869], [6230, 3809], 0, 319, 361)
    link([6070, 3993], [7477, 2325], 0, 269, 330)
    link([6143, 4047], [6783, 3838], 0, 154, 341)
    ram([6761, 3781], [7600, 2108], 0, 76)
    for (const s of both) ram([6464, 1370], [6022, 3931], s * 254, 72)
    profile(
      'metal',
      [
        [6716, 2662],
        [6822, 2250],
        [6940, 1570, 7514, 1551],
        [7782, 1630],
        [7810, 2051],
        [7158, 2453]
      ],
      0,
      721
    )
    for (let i = -2; i <= 2; i++) bar('panel', [6741, 2560, i * 136], [6706, 2696, i * 136], 29)
  }
  return finish()
}
for (const id of ['v16-backhoe', 'v17-compressor', 'v17-grader', 'v17-crawler'])
  await save(id, equipment(id), id === 'v16-backhoe' ? [-3, 2, 9] : [-4, 2, -8])
