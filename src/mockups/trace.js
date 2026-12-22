// A picture of a logo turned into filled outlines. Its colours are found here, so that the soft
// edge between two of them does not become a colour of its own. imagetracerjs
// (https://github.com/jankovicsandras/imagetracerjs, Unlicense) walks round each area of colour; the
// soft pixels there then say where the edge lies between them, and fit-curves.js draws it smoothly.
// Plain functions on pixels: `{ data, width, height }` as a canvas gives them.

import tracer from 'imagetracerjs'
import { fitClosed } from './fit-curves.js'
import { outlineBox } from './path-combine.js'
import { TRACE_LIMITS, holdRatio } from './drawn-artwork.js'

/** How closely the outlines follow the picture: how far off they may be and the shortest outline kept, in pixels. */
export const TRACE_DETAIL = Object.freeze({
  smooth: { label: 'Smooth', fit: 0.6, speck: 28 },
  normal: { label: 'Normal', fit: 0.25, speck: 14 },
  fine: { label: 'Fine', fit: 0.16, speck: 6 }
})
const CLEAR = 255

const linear = Float64Array.from({ length: 256 }, (_, i) => { const c = i / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 })
const lab = (R, G, B) => {
  const [r, g, b] = [linear[R], linear[G], linear[B]]
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const hex = (values) => '#' + values.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')
const labOf = (colour) => lab(...[1, 3, 5].map((i) => parseInt(colour.slice(i, i + 2), 16)))

/**
 * The flat colours of a picture, most of it first: `[{ hex, rgb, lab, share }]`. Only pixels whose
 * neighbours are the same colour count, which leaves out the blended ones along every edge.
 */
export const pictureColours = ({ data, width, height }, most = TRACE_LIMITS.colours) => {
  const found = new Map()
  let solid = 0
  const close = (i, j) => Math.abs(data[i] - data[j]) + Math.abs(data[i + 1] - data[j + 1]) + Math.abs(data[i + 2] - data[j + 2]) < 24 && data[j + 3] > 200
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const i = (y * width + x) * 4
    if (data[i + 3] <= 200 || !close(i, i - 4) || !close(i, i + 4) || !close(i, i - width * 4) || !close(i, i + width * 4)) continue
    solid++
    const key = (data[i] >> 3) << 10 | (data[i + 1] >> 3) << 5 | data[i + 2] >> 3
    const bin = found.get(key) ?? { count: 0, sum: [0, 0, 0] }
    bin.count++
    for (let c = 0; c < 3; c++) bin.sum[c] += data[i + c]
    found.set(key, bin)
  }
  const bins = [...found.values()].map(({ count, sum }) => { const rgb = sum.map((value) => value / count); return { count, rgb, lab: lab(...rgb.map(Math.round)) } }).sort((a, b) => b.count - a.count)
  const groups = []
  for (const bin of bins) {
    const near = groups.find((group) => far(group.lab, bin.lab) < 0.055)
    if (near) near.count += bin.count
    else groups.push({ ...bin })
  }
  return groups.sort((a, b) => b.count - a.count).filter(({ count }, i) => i === 0 || count > Math.max(12, solid * 0.002)).slice(0, most)
    .map(({ rgb, lab: at, count }) => ({ hex: hex(rgb), rgb, lab: at, share: count / solid }))
}

/** Whether most of the rim of a picture is one of these colours: which, or -1. A clear rim has none. */
const groundOf = (index, width, height, count) => {
  const rim = new Array(count).fill(0)
  let total = 0
  const see = (x, y) => { total++; const at = index[y * width + x]; if (at !== CLEAR) rim[at]++ }
  for (let x = 0; x < width; x++) { see(x, 0); see(x, height - 1) }
  for (let y = 1; y < height - 1; y++) { see(0, y); see(width - 1, y) }
  const at = rim.indexOf(Math.max(...rim))
  return rim[at] > total * 0.6 ? at : -1
}

/** How far along the way from one colour to the other a pixel is, `rgba` against `rgb`; clear counts as `null`. */
const share = (data, p, from, to) => {
  if (!from || !to) return to ? data[p + 3] / 255 : 1 - data[p + 3] / 255
  let [top, bottom] = [0, 0]
  for (let c = 0; c < 3; c++) { const way = to[c] - from[c]; top += (data[p + c] - from[c]) * way; bottom += way * way }
  return bottom ? top / bottom : 0
}

/** The place in the palette of each pixel. One that is between two colours goes with its neighbours. */
const sorted = ({ data, width, height }, palette) => {
  const index = new Uint8Array(width * height).fill(CLEAR), unsure = [], known = new Map()
  for (let i = 0; i < index.length; i++) {
    const p = i * 4
    if (data[p + 3] < 128) continue
    const key = data[p] << 16 | data[p + 1] << 8 | data[p + 2]
    let at = known.get(key)
    if (at === undefined) {
      const seen = [data[p], data[p + 1], data[p + 2]], all = palette.map((entry) => far(entry.rgb, seen)), nearest = Math.min(...all)
      at = { index: all.indexOf(nearest), sure: nearest < 20, all }
      known.set(key, at)
    }
    index[i] = at.index
    if (!at.sure && palette.length > 2) unsure.push(i, at)
  }
  // Of the colours that are certain close by, the one most like it.
  const sure = new Uint8Array(index.length).fill(1)
  for (let k = 0; k < unsure.length; k += 2) sure[unsure[k]] = 0
  const next = []
  for (let k = 0; k < unsure.length; k += 2) {
    const i = unsure[k], x = i % width, y = (i - x) / width, around = new Set()
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
      const X = x + dx, Y = y + dy, j = Y * width + X
      if (X >= 0 && Y >= 0 && X < width && Y < height && sure[j] && index[j] !== CLEAR) around.add(index[j])
    }
    next.push(around.size ? [...around].sort((a, b) => unsure[k + 1].all[a] - unsure[k + 1].all[b])[0] : index[i])
  }
  next.forEach((value, k) => { index[unsure[k * 2]] = value })
  return index
}

const n = (value) => String(Math.round(value * 100) / 100 || 0)
const outline = (points, allowed) => {
  const { start, pieces } = fitClosed(points, allowed)
  return `M${start.map(n).join(' ')}${pieces.map((piece) => (piece.length === 1 ? 'L' : 'C') + piece.flat().map(n).join(' ')).join('')}Z`
}

/**
 * The picture as a drawing (drawn-artwork.js): `{ drawing, colours, ground }`. `colours` is how many
 * to keep, or 0 for as many as it has; `clear` leaves out the colour behind it; `match` names
 * colours, `[hex]`, that each one found is swapped for the nearest of.
 */
export const tracePicture = (picture, { colours = 0, detail = 'normal', clear = true, match = null, name = '' } = {}) => {
  const { width, height } = picture
  const all = pictureColours(picture)
  if (!all.length) throw new Error('No flat colours were found. Tracing suits logos and drawings, not photographs.')
  // One colour more is looked for when one of them is to be left out.
  const first = groundOf(sorted(picture, all), width, height, all.length)
  const leaves = clear && first >= 0 && all.length > 1
  const palette = colours ? all.filter((_, i) => i === first && leaves ? true : all.slice(0, i).filter((__, j) => !(leaves && j === first)).length < colours) : all
  const index = sorted(picture, palette)
  const ground = leaves ? palette.indexOf(all[first]) : -1
  const { fit, speck } = TRACE_DETAIL[detail]
  // The tracer wants a rim of nothing round the picture.
  const array = Array.from({ length: height + 2 }, (_, y) => Array.from({ length: width + 2 }, (__, x) => {
    if (!x || !y || x > width || y > height) return -1
    const at = index[(y - 1) * width + x - 1]
    return at === CLEAR || at === ground ? -1 : at
  }))
  const { data } = picture
  /** The corners of pixels an outline passes, as points where the edge lies between the pixels on either side. */
  const edgeOf = (corners, own) => corners.flatMap(({ x, y }, k) => {
    const next = corners[(k + 1) % corners.length], dx = next.x - x, dy = next.y - y
    if (Math.abs(dx) + Math.abs(dy) !== 1) return []
    // The two pixels the step runs between.
    const [a, b] = dx ? [[Math.min(x, next.x), y - 1], [Math.min(x, next.x), y]] : [[x - 1, Math.min(y, next.y)], [x, Math.min(y, next.y)]]
    const in_ = ([X, Y]) => X >= 0 && Y >= 0 && X < width && Y < height
    const middle = [x + dx / 2, y + dy / 2]
    if (!in_(a) || !in_(b)) return [middle]
    const place = ([X, Y]) => Y * width + X
    const [mine, other] = index[place(a)] === own ? [a, b] : [b, a]
    const beyond = index[place(other)] === CLEAR ? null : palette[index[place(other)]].rgb
    const [here, there] = [mine, other].map((pixel) => share(data, place(pixel) * 4, beyond, palette[own].rgb))
    if (here - there < 0.05) return [middle]
    const t = Math.min(1, Math.max(0, (here - 0.5) / (here - there)))
    return [[mine[0] + 0.5 + (other[0] - mine[0]) * t, mine[1] + 0.5 + (other[1] - mine[1]) * t]]
  })
  const shapes = []
  palette.forEach((entry, i) => {
    if (i === ground) return
    const paths = tracer.pathscan(tracer.layeringstep({ array, palette }, i), speck)
    const d = paths.map(({ points }) => edgeOf(points, i)).filter((points) => points.length > 3).map((points) => outline(points, fit)).join('')
    if (!d) return
    const fill = match?.length ? match.map((colour) => [colour, far(labOf(colour), entry.lab)]).sort((a, b) => a[1] - b[1])[0][0].toLowerCase() : entry.hex
    const same = shapes.find((shape) => shape.fill === fill)
    if (same) same.d += d
    else shapes.push({ fill, d })
  })
  if (!shapes.length) throw new Error('Nothing is left of this picture. Keep its background, or choose more detail.')
  if (shapes.reduce((sum, { d }) => sum + d.length, 0) > TRACE_LIMITS.outline) throw new Error('This picture has too much detail to trace. Choose Smooth or fewer colours; photographs do not suit tracing.')
  return { drawing: { type: 'traced', name: name.slice(0, 60), ...trimmed(shapes, width, height) }, colours: all.length - (leaves ? 1 : 0), ground: ground >= 0 ? palette[ground].hex : null }
}

/** The outlines moved to the corner of the smallest box that holds them all. */
const trimmed = (shapes, width, height) => {
  const { x1, y1, x2, y2 } = outlineBox(shapes.map(({ d }) => d).join('')) ?? { x1: 0, y1: 0, x2: width, y2: height }
  const wide = Math.max(1, x2 - x1), tall = Math.max(1, y2 - y1), ratio = holdRatio(wide / tall)
  const box = { width: Math.max(wide, tall * ratio), height: Math.max(tall, wide / ratio) }
  const [dx, dy] = [(box.width - wide) / 2 - x1, (box.height - tall) / 2 - y1]
  return { width: Math.round(box.width * 10) / 10, height: Math.round(box.height * 10) / 10, shapes: shapes.map(({ fill, d }) => ({ fill, d: d.replace(/(-?[\d.]+) (-?[\d.]+)/g, (_, x, y) => `${n(Number(x) + dx)} ${n(Number(y) + dy)}`) })) }
}
