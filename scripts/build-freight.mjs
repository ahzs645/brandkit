// Rebuild the four related models and their catalogue thumbnails.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { freightRails } from './period-bodywork.mjs'
import { bodyShop, vec, save } from './fleet-mesh.mjs'
import { FREIGHT, freightSpec, cabProfile, doorProfile, sideGlass, fuel } from '../src/mockups/freight.js'

const build = (id) => {
  const { length, cab, box, axles, height, floor, rigid, radius } = freightSpec(id)
  const { add, block, rod, profile, part, finish } = bodyShop(id)
  const sides = [-1, 1]
  for (const x of axles) {
    part('Axle ' + x)
    rod('chassis', vec(x, radius, -970), vec(x, radius, 970), 93)
    for (const s of sides) {
      const hub = (role, r, z, d) => rod(role, vec(x, radius, s * z), vec(x, radius, s * (z + d)), r, 48)
      for (const z of x === 780 ? [1010] : [750, 1060]) {
        hub('tyre', radius, z - 129, 258)
        for (const sign of sides) {
          const torus = new T.TorusGeometry(454, 61, 12, 48)
          torus.scale(1, 1, 0.7)
          add('tyre', torus.translate(x, radius, s * (z + sign * 111)))
        }
      }
      const edge = x === 780 ? 1175 : 1225
      hub('rim', 305, edge - 65, 63)
      hub('metal', 264, edge - 3, 6)
      hub('panel', 155, edge, 11)
      hub('rim', 100, edge + 9, 10)
      for (let i = 0; i < 10; i++) {
        const circle = (role, radiusOnHub, r, off) => {
          const a = (Math.PI * i) / 5
          const dot = (dz) => vec(x + radiusOnHub * Math.cos(a), radius + radiusOnHub * Math.sin(a), (edge + dz) * s)
          rod(role, dot(off), dot(off + 6), r)
        }
        circle('black', 222, 27, 2)
        circle('rim', 129, 12, 10)
      }
    }
  }
  if (cab) {
    part('Tractor frame')
    const end = rigid ? length : 5350
    for (const s of sides) {
      block('chassis', 90, 740, 485 * s, end - 90, 305, 134)
      block('chassis', 1440, 414, 1095 * s, 398, 160, 220)
      block('rim', 1440, 427, 1193 * s, 386, 34, 110)
      block('metal', fuel.x, fuel.y, 867 * s, fuel.w, fuel.h, 582, 68)
      for (const x of [fuel.x + 138, fuel.x + fuel.w - 178]) block('chassis', x, 336, 867 * s, 44, 598, 606, 38)
      rod('rim', vec(2410, 910, 1030 * s), vec(2410, 986, 1030 * s), 62)
      block('chassis', end - (rigid ? 1880 : 94), 210, 916 * s, 40, 726, 614)
      if (!rigid) block('chassis', 2925, 252, 916 * s, 39, 691, 614)
    }
    block('chassis', end - 110, 760, 0, 110, 276, 1620)
    if (!rigid) {
      block('chassis', 2890, 1035, 0, 2390, 69, 2430, 24)
      rod('panel', vec(4070, 1035, 0), vec(4070, 1280, 0), 475, 32)
    }
    part('Cab')
    profile('paint', cabProfile, 0, 2340, 25)
    block('metal', 0, 448, 0, 163, 254, 2440, 32)
    block('black', 19, 797, 0, 105, 958, 1575, 36)
    for (let i = 0; i < 10; i++) block('metal', 13, 855 + i * 90, 0, 58, 28, 1518, 8)
    for (const s of sides) {
      const trim = (role, x, y, w, h, d = 28, r = 6) => block(role, x, y, 1176 * s, w, h, d, r)
      // Windscreens follow the sloping front of the profile.
      for (const [role, w, h, x] of [
        ['black', 1010, 627, 76],
        ['glass', 966, 580, 66]
      ]) {
        const pane = new RoundedBoxGeometry(32, h, w, 2, 16)
        add(role, pane.rotateZ(-0.137).translate(x, 2260, 525 * s))
      }
      rod('seam', vec(33, 1980, 948 * s), vec(84, 2200, 228 * s), 11)
      block('chassis', 21, 804, 956 * s, 68, 274, 314, 30)
      rod('lamp', vec(17, 942, 956 * s), vec(5, 942, 956 * s), 110, 32)
      block('amber', 25, 1150, 956 * s, 44, 104, 260, 13)
      for (const z of [168, 587, 985]) block('amber', 130, 2696, z * s, 48, 59, 116, 22)
      // Door gap and vent window.
      profile('seam', doorProfile, s * 1172, 10)
      const inset = doorProfile.map((p) => p.map((v, i) => (i % 2 ? 1880 + (v - 1880) * 0.979 : 770 + (v - 770) * 0.97)))
      profile('paint', inset, s * 1181, 11)
      profile('glass', sideGlass, s * 1192, 13)
      trim('metal', 564, 1990, 18, 521, 54)
      trim('black', 972, 1882, 188, 46, 57)
      trim('rim', 980, 1893, 168, 25, 74)
      trim('chassis', 1380, 2200, 166, 298)
      for (let n = 0; n < 5; n++) trim('panel', 1390, 2210 + n * 54, 146, 24, 39)
      trim('panel', 1300, 1202, 37, 685, 48)
      trim('amber', 80, 975, 98, 60, 40)
      for (const y of [1880, 2290]) rod('rim', vec(326, y, s * 1190), vec(259, y, s * 1371), 14)
      block('metal', 216, 1770, 1370 * s, 100, 590, 100, 35)
      block('glass', 302, 1794, 1370 * s, 14, 544, 80)
    }
    if (!rigid) {
      // G16 shows one capped stack at the trailing edge of the cab.
      rod('chassis', vec(2014, 931, -921), vec(2014, 1725, -921), 114)
      rod('paint', vec(2014, 1141, -921), vec(2014, 3084, -921), 86)
      rod('seam', vec(2014, 3025, -921), vec(2014, 3061, -921), 156)
      const cap = new T.CylinderGeometry(69, 139, 99, 32)
      add('paint', cap.translate(2014, 3110.5, -921))
    }
    block('glass', 1844, 2020, 0, 25, 445, 1420)
  }
  if (box !== null) {
    part('Cargo body')
    const span = length - box
    if (id === 'semi') freightRails(block, box, length, height, floor, 1250)
    block('box', box + 16, floor, 0, span - 39, height - floor, 2480)
    block('chassis', box + 10, floor - 102, 0, span - 20, 102, 2492)
    for (const s of sides) {
      for (const x of [box, length - 70]) block('metal', x, floor, 1225 * s, 70, height - floor - (id === 'semi' ? 36 : 0), 50)
      for (const y of [floor, height - (id === 'semi' ? 74 : 42)]) block('metal', box, y, 1245 * s, span, 42, 10)
      block('metal', box, floor + 139, 1244 * s, span, 18, 12)
      for (const x of [box + 97, length - 128]) {
        block('amber', x, height - 93, 1246 * s, 86, 43, 8)
        block('red', x, floor + 39, 86 * s + 1159 * s, 86, 51, 10)
      }
      for (const x of [box + 25, length - 37]) {
        block('metal', x, floor, 0, 12, 78, 2470)
        block('metal', x, height - 49, 0, 12, 49, 2470)
      }
      // Rear door hinges and vertical locking bars.
      for (let i = 0; i < 4; i++) block('metal', length - 33, floor + 226 + i * 733, 1118 * s, 33, 60, 219)
      rod('metal', vec(length - 17, floor + 114, s * 209), vec(length - 17, height - 112, s * 209), 16)
      block('panel', length - 35, floor + 722, 342 * s, 35, 49, 271)
      for (let j = 0; j < 5; j++) block('rim', length - 26, floor + 184, (112 + j * 224) * s, 4, 400, 92)
      if (!rigid) {
        block('chassis', box + 2710, cab ? 992 : 48, s * 904, 153, cab ? 218 : 1160, 160)
        block('panel', box + 2629, cab ? 968 : 0, s * 904, 310, 59, 287)
        rod('chassis', vec(box + 2800, cab ? 1070 : 423, s * 904), vec(box + 3570, 1200, s * 904), 35)
        block('chassis', length - 493, 217, 926 * s, 44, 942, 592)
      }
      block('chassis', length - 216, 379, s * 933, 101, floor - 386, 70)
      block('red', length - 74, floor - 95, 936 * s, 66, 86, 315)
    }
    block('metal', length - 120, 325, 0, 120, 113, 2360, 14)
    block('seam', length - 24, floor + 72, 0, 17, height - floor - 114, 18)
    if (!rigid) block('chassis', length - 2950, 774, 0, 2580, 421, 1030)
  }
  return finish()
}

for (const id of Object.keys(FREIGHT)) await save(id, build(id))
