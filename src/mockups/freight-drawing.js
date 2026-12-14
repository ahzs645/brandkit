// Analytic elevations. The SVG and GLB have the same mm coordinate system,
// including the curved cab outline and the wheel and window centres. Only the
// body is reflected on the right side. Artwork stays in the reading frame.
import { freightSpec, cabProfile, doorProfile, sideGlass, fuel } from './freight.js'

const profile = (points) => points.map((p, i) => (!i ? 'M' : p.length === 2 ? 'L' : 'Q') + p.join(' ')).join('') + 'Z'
const ink = '#242520',
  paper = '#fffef8',
  metal = '#eae9e1'
const path = (d, fill = 'none', stroke = 11, extra = '') => `<path ${extra} d="${d}" fill="${fill}" stroke-width="${stroke}"/>`
const rect = (x, y, w, h, fill = 'none', r = 0, stroke = 11) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" stroke-width="${stroke}"/>`
const circle = (x, y, r, fill, stroke = ink, line = 12) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${stroke}" stroke-width="${line}"/>`
const both = (draw) => [-1, 1].map(draw).join('')
const repeat = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join('')
const panel = (x, y, w, h) => `M${x} ${y}h${w}v${h}h-${w}Z`

export const freightDrawing = ({ project, name, width, height, density }) => {
  const spec = freightSpec(project.model)
  if (!spec) return null
  const { length: L, height: H, box: B, cab, rigid, axles, floor: Y, radius: R } = spec
  const cargo = project.configuration?.cargoPaint ?? project.paint
  const s = density / 1000,
    side = name === 'left' || name === 'right',
    top = name === 'top'
  const sx = name === 'right' ? -s : s
  const tx = width / 2 - (side || top ? (sx * L) / 2 : 0)
  const ty = height / 2 + (top ? 0 : (s * H) / 2)
  const transform = `translate(${tx} ${ty}) scale(${sx} ${-s})`
  const group = (markup) =>
    `<g transform="${transform}" stroke="${ink}" stroke-linejoin="round" stroke-linecap="round">${markup}</g>`
  let base = '',
    detail = '',
    mask = '',
    count = 0
  const paint = (d, fill, holes = '') => {
    const role = count++ === 0 ? 'paint' : 'cargo'
    base += path(d, fill, 23, `id="${name}-${role}"`)
    mask += `<path transform="${transform}" clip-rule="evenodd" d="${d}${holes}"/>`
    detail += path(d, 'none', 19)
  }
  if (side) {
    const wheels = axles.map((x) => circle(x, R, R - 4, ink) + circle(x, R, 294, 'none', paper, 18)).join('')
    base += rect(cab ? 1360 : L - 2960, 739, cab ? (rigid ? L : 5350) - 1390 : 2670, 306, ink)
    if (B !== null) {
      if (!rigid) {
        const start = cab ? 993 : 30
        base +=
          rect(B + 2690, start, 158, Y - start, ink) +
          rect(B + 2616, start - 25, 312, 56, ink) +
          path(`M${B + 2770} ${start + 146}L${B + 3550} ${Y - 30}`, 'none', 35)
        base += rect(L - 500, 225, 44, Y - 264, ink)
      }
      base += rect(L - 214, 390, 95, Y - 391, ink) + rect(L - 223, 329, 223, 104, metal, 18)
      paint(panel(B, Y, L - B, H - Y), cargo)
      detail += rect(B + 61, Y + 170, L - B - 122, H - Y - 223) + path(`M${B + 10} ${Y + 128}H${L - 10}`)
      base += rect(B, Y - 99, L - B, 99, ink)
      if (rigid) base += rect(L - 1920, 189, 43, 676, ink)
    }
    if (cab) {
      if (!rigid) {
        base +=
          rect(2890, 1021, 2390, 78, ink) +
          rect(3595, 1097, 948, 175, ink, 70) +
          path('M2940 1040L2810 246M5180 1040L5350 265', 'none', 39) +
          rect(1929, 945, 170, 2165, project.paint, 59, 19) +
          path('M1858 3025H2170L2083 3160H1945Z', ink)
      }
      base +=
        rect(1440, 440, 385, 139, ink, 16) +
        rect(1410, 421, 409, 42, paper) +
        rect(fuel.x, fuel.y, fuel.w, fuel.h, metal, 63, 18) +
        rect(2112, 338, 41, 592, ink) +
        rect(2635, 338, 41, 592, ink) +
        rect(2345, 910, 122, 67, metal, 22)
      paint(profile(cabProfile), project.paint, profile(sideGlass))
      detail +=
        path(profile(doorProfile), 'none', 16) +
        path(profile(sideGlass), paper, 18) +
        path('M566 1990V2509M583 1990V2509M352 1156H1283M218 520Q299 1070 780 1070Q1247 1070 1343 579') +
        path('M71 1983L151 2549L219 2556L158 1983Z', paper, 15) +
        rect(977, 1887, 173, 42, ink, 17) +
        rect(1023, 1289, 97, 132, 'none', 8) +
        rect(1381, 2208, 160, 289, 'none', 12) +
        rect(1298, 1210, 32, 656, ink, 11) +
        rect(0, 447, 163, 252, paper, 21, 19) +
        rect(52, 815, 65, 260, paper, 19) +
        path('M339 1850L254 1910V2244L314 2298', 'none', 17) +
        rect(202, 1771, 101, 586, paper, 30, 14)
    }
    base += `<g id="${name}-wheels">${wheels}</g>`
  } else if (top) {
    base += rect(cab ? 430 : 90, -604, (cab && !rigid ? 5350 : L) - 500, 1208, ink)
    for (const x of axles) base += both((sign) => rect(x - R, sign * 990 - 226, R * 2, 452, ink, 63))
    if (cab) {
      base += rect(fuel.x, -1154, fuel.w, 2308, metal, 50)
      if (!rigid) base += circle(4070, 0, 470, '#55564e') + circle(2014, -921, 156, ink)
      paint(panel(143, -1169, 1696, 2338), project.paint)
      detail +=
        rect(27, -1153, 154, 2306, paper, 36) +
        rect(0, -1213, 65, 2426, metal, 22) +
        rect(264, -1057, 1450, 2114, 'none', 116) +
        both(
          (sign) => rect(212, sign * 1367 - 46, 115, 92, paper, 22) + path(`M292 ${sign * 1150}L271 ${sign * 1340}`, 'none', 19)
        )
    }
    if (B !== null) {
      paint(panel(B, -1250, L - B, 2500), cargo)
      detail += rect(B + 64, -1197, L - B - 128, 2394)
    }
  } else {
    const rear = name === 'rear'
    base += both(
      (sign) => rect(sign * 924 - 296, 0, 592, 1027, ink, 68) + path(`M${sign * 928} 10v480`, 'none', 10, 'stroke="#70716b"')
    )
    base += rect(-1085, 532, 2170, 508, ink)
    if (B !== null) {
      // Hide the front trailer panel behind the cab on a coupled vehicle.
      const trim = rear ? panel(-11, Y + 60, 22, H - Y - 115) : cab ? panel(-1180, Y, 2360, 2880 - Y) : ''
      paint(panel(-1250, Y, 2500, H - Y), cargo, trim)
      detail += rect(-1188, Y + 151, 2376, H - Y - 212)
      base += rect(-1250, Y - 110, 2500, 109, ink)
      if (rear) {
        detail +=
          path(`M0 ${Y}V${H}`, 'none', 18) +
          both(
            (sign) =>
              repeat(5, (i) => rect(sign * (122 + i * 222) - 46, Y + 219, 92, 400, paper, 2, 7)) +
              repeat(4, (i) => rect(sign * 1110 - 92, Y + 236 + 715 * i, 184, 57, metal, 5, 8)) +
              rect(sign * 211 - 12, Y + 92, 24, H - Y - 176, metal, 6, 7) +
              rect(sign * 348 - 134, Y + 692, 268, 39, ink, 10)
          )
        base += rect(-1174, 332, 2348, 115, metal, 13, 17)
      } else if (!cab) {
        base +=
          both((sign) => rect(sign * 909 - 77, 37, 154, Y - 139, ink) + rect(sign * 909 - 142, 0, 284, 54, ink)) +
          path('M-888 291L-286 1191M888 291L286 1191', 'none', 62)
      }
    }
    if (cab && (!rear || B === null)) {
      if (!rigid)
        base +=
          rect((rear ? 921 : -921) - 86, 2225, 172, 858, project.paint) +
          rect((rear ? 921 : -921) - 156, 3025, 312, 130, ink, 62)
      const face = 'M-1180 551V2664Q-1180 2880 -940 2880H940Q1180 2880 1180 2664V551Z'
      const glass = rear ? panel(-716, 2023, 1432, 442) : panel(-1041, 1958, 2082, 607)
      paint(face, project.paint, glass)
      detail += both(
        (sign) =>
          rect(sign * 1365 - 45, 1770, 90, 590, paper, 20) +
          path(`M${sign * 1170} 1922H${sign * 1356}M${sign * 1170} 2264H${sign * 1356}`, 'none', 22)
      )
      if (rear) {
        detail +=
          rect(-713, 2023, 1426, 442, paper, 30, 20) + rect(-1217, 550, 2434, 563, ink) + rect(-478, 1099, 956, 152, ink, 57)
      } else {
        detail +=
          rect(-1220, 449, 2440, 248, paper, 39, 23) +
          rect(-791, 797, 1582, 960, ink, 33) +
          repeat(10, (i) => rect(-747, 844 + i * 92, 1494, 22, metal, 2, 0)) +
          both(
            (sign) =>
              rect(sign * 529 - 502, 1952, 1004, 618, paper, 47, 20) +
              circle(sign * 954, 950, 118, paper) +
              rect(sign * 952 - 113, 1150, 226, 95, metal, 13) +
              path(`M${sign * 898} 1972L${sign * 203} 2162`, 'none', 17) +
              repeat(3, (i) => rect(sign * (170 + 397 * i) - 46, 2696, 92, 46, paper, 18))
          )
      }
    }
  }
  return { body: group(base), mask, detail: group(detail) }
}

// The G16 figure is a composite, not a photograph taken with one camera.
// Keep the tractor in true profile. The trailer's top and bottom rails
// converge independently at the four measured corners on each visible face.
export const manualPerspective = ({ project, layers, areas, artwork }) => {
  const { box, length, floor, height } = freightSpec(project.model)
  const scale = 76
  const tractor = freightSpec('tractor')
  const cab = freightDrawing({
    project: { ...project, model: 'tractor' },
    name: 'right',
    width: (tractor.length * scale) / 1000,
    height: (tractor.height * scale) / 1000,
    density: scale
  })
  const cargo = project.configuration.cargoPaint
  // [upper left, upper right, lower left, lower right] in the illustration.
  const side = [
    [66, 285],
    [447, 238],
    [66, 477],
    [445, 505]
  ]
  const front = [
    [447, 238],
    [579, 272],
    [445, 505],
    [577, 498]
  ]
  const vector = (a, b) => [b[0] - a[0], b[1] - a[1]]
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
  const interpolate = ([a, b, c, d], u, v) => mix(mix(a, b, u), mix(c, d, u), v)
  const frame = (plane, du, dv) => {
    const corners = [
      [du, dv],
      [1 - du, dv],
      [1 - du, 1 - dv],
      [du, 1 - dv]
    ]
    return 'M' + corners.map(([u, v]) => interpolate(plane, u, v).join(',')).join('L') + 'Z'
  }
  const marks = layers
    .map((layer, index) => {
      const area = areas[layer.area]
      if (!['right', 'right-unit', 'right-body', 'front'].includes(layer.area)) return ''
      const { placement: p } = layer
      const w = p.width * 1000,
        h = w / layer.aspect
      const y = area.origin[1] + p.v
      let matrix
      if (['right', 'right-unit'].includes(layer.area)) {
        const x = length / 2000 + area.origin[0] - p.u
        matrix = [0.076, 0, 0, 0.076, 774 - scale * x, 600 - scale * y]
      } else {
        const isEnd = layer.area === 'front'
        const plane = isEnd ? front : side
        const span = isEnd ? 2500 : length - box
        const u = 0.5 + (p.u * 1000) / span
        const v = (height - y * 1000) / (height - floor)
        // A local affine basis preserves the source SVG for each decal.
        const dx = vector(interpolate(plane, 0, v), interpolate(plane, 1, v)).map((a) => a / span)
        const dy = vector(interpolate(plane, u, 0), interpolate(plane, u, 1)).map((a) => a / (height - floor))
        matrix = [...dx, ...dy, ...interpolate(plane, u, v)]
      }
      const id = 'figure-mark-' + (index + 1)
      return `<g id="${id}" transform="matrix(${matrix.join(' ')}) rotate(${-p.rotation}) translate(${-w / 2} ${-h / 2})">${artwork(layer.url, id, w, h)}</g>`
    })
    .join('')
  const tyre = (x, y, r) =>
    `<ellipse cx="${x}" cy="${y}" rx="${r * 0.61}" ry="${r}" fill="${ink}"/><ellipse cx="${x - 2}" cy="${y}" rx="${r * 0.33}" ry="${r * 0.56}" stroke="${paper}" stroke-width="1" fill="none"/>`
  return `<g transform="scale(3) translate(-51 -222)">
    <g transform="translate(${774 - tractor.length * 0.076} ${600 - tractor.height * 0.076})">${cab.body}${cab.detail}</g>
    <g stroke="${ink}" stroke-width="1.3" stroke-linejoin="round">
      <path d="M74 446L311 476V492H257L235 508H96L75 496Z" fill="${ink}"/>
      ${tyre(263, 494, 26)}${tyre(235, 493, 25)}
      <path d="M93 465L163 475Q182 497 158 524H132L98 516ZM99 497H246V503H99Z" fill="${ink}"/>
      ${tyre(98, 496, 25)}${tyre(130, 499, 27)}
      <path d="M112 484Q121 510 107 519M146 485Q156 506 142 524" fill="none" stroke="${metal}" stroke-width=".8"/>
      <path d="M75 451L444 498V507L75 463ZM67 467H74V496H67Z" fill="${ink}"/>
      ${path(frame(side, 0, 0), cargo, 2, 'id="trailer-side"')}
      ${path(frame(front, 0, 0), cargo, 2, 'id="trailer-front"')}
      ${path(frame(side, 0.012, 0.021), 'none', 0.82)}
      ${path(frame(front, 0.033, 0.021), 'none', 0.82)}
      ${path('M71 459L440 482M71 461L440 484M450 484L573 479', 'none', 0.84)}
    </g>
    <g id="figure-artwork">${marks}</g>
  </g>`
}
