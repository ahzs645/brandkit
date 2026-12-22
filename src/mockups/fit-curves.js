// A closed run of points as lines and curves: corners are found first and kept sharp, then each
// stretch between them is fitted as in Schneider's "An algorithm for automatically fitting digitized
// curves" (Graphics Gems, 1990). Points are `[x, y]`, close together and in order.

const minus = ([a, b], [c, d]) => [a - c, b - d]
const plus = ([a, b], [c, d], t = 1) => [a + c * t, b + d * t]
const dot = ([a, b], [c, d]) => a * c + b * d
const size = ([a, b]) => Math.hypot(a, b)
const unit = (v) => { const length = size(v) || 1; return [v[0] / length, v[1] / length] }

const bezier = ([a, b, c, d], t) => { const s = 1 - t; return [0, 1].map((i) => s * s * s * a[i] + 3 * s * s * t * b[i] + 3 * s * t * t * c[i] + t * t * t * d[i]) }

/** Cubic from the first point to the last, leaving along `out` and arriving against `back`. */
const cubic = (points, at, out, back) => {
  const first = points[0], last = points.at(-1)
  let [c00, c01, c11, x0, x1] = [0, 0, 0, 0, 0]
  points.forEach((point, i) => {
    const t = at[i], s = 1 - t, b1 = 3 * s * s * t, b2 = 3 * s * t * t, a0 = [out[0] * b1, out[1] * b1], a1 = [back[0] * b2, back[1] * b2]
    const base = s * s * s + b1, end = b2 + t * t * t, rest = [point[0] - first[0] * base - last[0] * end, point[1] - first[1] * base - last[1] * end]
    c00 += dot(a0, a0); c01 += dot(a0, a1); c11 += dot(a1, a1); x0 += dot(a0, rest); x1 += dot(a1, rest)
  })
  const det = c00 * c11 - c01 * c01, reach = size(minus(last, first))
  let left = det ? (x0 * c11 - x1 * c01) / det : 0, right = det ? (c00 * x1 - c01 * x0) / det : 0
  if (!(left > reach * 0.01) || !(right > reach * 0.01) || left > reach * 3 || right > reach * 3) left = right = reach / 3
  return [first, plus(first, out, left), plus(last, back, right), last]
}
const worst = (points, curve, at) => points.reduce((most, point, i) => { const off = size(minus(bezier(curve, at[i]), point)); return off > most.off ? { off, i } : most }, { off: 0, i: points.length >> 1 })
/** Each point's place along the curve, brought closer by a step of Newton's method. */
const closer = (points, curve, at) => {
  const [a, b, c, d] = curve
  return points.map((point, i) => {
    const t = at[i], s = 1 - t, off = minus(bezier(curve, t), point)
    const first = [0, 1].map((k) => 3 * (s * s * (b[k] - a[k]) + 2 * s * t * (c[k] - b[k]) + t * t * (d[k] - c[k])))
    const second = [0, 1].map((k) => 6 * (s * (c[k] - 2 * b[k] + a[k]) + t * (d[k] - 2 * c[k] + b[k])))
    const slope = dot(first, first) + dot(off, second)
    return slope ? Math.min(1, Math.max(0, t - dot(off, first) / slope)) : t
  })
}
const straight = (points, allowed) => {
  const first = points[0], along = minus(points.at(-1), first), length = size(along)
  return points.every((point) => { const [x, y] = minus(point, first); return (length < 1e-6 ? Math.hypot(x, y) : Math.abs(x * along[1] - y * along[0]) / length) <= allowed })
}
const lookout = (points, i, way, reach) => { const near = points.slice(Math.max(0, way < 0 ? i - reach : i + 1), way < 0 ? i : i + reach + 1); return unit(near.reduce((sum, point) => plus(sum, minus(point, points[i])), [0, 0])) }

const fit = (points, out, back, allowed, reach, depth = 0) => {
  // Lines are held to less than curves are, so that a shallow curve is not flattened.
  if (points.length < 3 || straight(points, allowed * 0.6)) return [[points.at(-1)]]
  const lengths = [0]
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + size(minus(points[i], points[i - 1])))
  let at = lengths.map((length) => length / lengths.at(-1)), curve, most
  for (let round = 0; round < 5; round++) {
    curve = cubic(points, at, out, back)
    most = worst(points, curve, at)
    if (most.off <= allowed) return [curve.slice(1)]
    if (most.off > allowed * 6) break
    at = closer(points, curve, at)
  }
  if (depth > 24) return [curve.slice(1)]
  const split = Math.min(points.length - 2, Math.max(1, most.i))
  const through = unit(minus(lookout(points, split, 1, reach), lookout(points, split, -1, reach)))
  return [...fit(points.slice(0, split + 1), out, [-through[0], -through[1]], allowed, reach, depth + 1), ...fit(points.slice(split), through, back, allowed, reach, depth + 1)]
}

/**
 * The parts of a run that are lines, `[from, to]`: long enough, and leaning to neither side, which
 * even a very shallow curve does.
 */
const linesIn = (points) => {
  const found = []
  for (let i = 0; i < points.length - 8;) {
    let j = i + 8
    if (!straight(points.slice(i, j + 1), 0.2)) { i++; continue }
    while (j + 1 < points.length && straight(points.slice(i, j + 2), 0.2)) j += j + 8 < points.length && straight(points.slice(i, j + 9), 0.2) ? 8 : 1
    const trim = Math.floor((j - i) / 10), [a, b] = [i ? i + trim : i, j < points.length - 1 ? j - trim : j]
    const along = minus(points[b], points[a]), length = size(along)
    const lean = points.slice(a, b + 1).reduce((sum, point) => { const [x, y] = minus(point, points[a]); return sum + (x * along[1] - y * along[0]) / length }, 0) / (b - a + 1)
    if (length > 14 && Math.abs(lean) < 0.035) { found.push([a, b]); i = b } else i += Math.max(1, Math.floor((j - i) / 4))
  }
  return found
}
/** A run between two corners: its lines, and curves that leave and meet them along their direction. */
const drawn = (points, out, back, allowed, reach) => {
  const pieces = []
  let [from, leaving] = [0, out]
  for (const [a, b] of linesIn(points)) {
    const along = unit(minus(points[b], points[a]))
    if (a > from) pieces.push(...fit(points.slice(from, a + 1), leaving, [-along[0], -along[1]], allowed, reach))
    pieces.push([points[b]])
    ;[from, leaving] = [b, along]
  }
  if (from < points.length - 1) pieces.push(...fit(points.slice(from), leaving, back, allowed, reach))
  return pieces
}

/** Where a closed run turns sharply: places in it, in order. */
const cornersOf = (points, reach) => {
  const count = points.length, at = (i) => points[((i % count) + count) % count]
  const turn = points.map((point, i) => { const before = unit(minus(point, at(i - reach))), after = unit(minus(at(i + reach), point)); return Math.acos(Math.max(-1, Math.min(1, dot(before, after)))) })
  return turn.flatMap((value, i) => {
    if (value < 0.75) return []
    for (let k = -reach; k <= reach; k++) { const other = turn[((i + k) % count + count) % count]; if (other > value || (other === value && k < 0)) return [] }
    return [i]
  })
}
/** The point where the straight run into a corner and the one out of it meet. */
const sharpened = (points, i, reach) => {
  const count = points.length, at = (k) => points[((k % count) + count) % count]
  const line = (way) => { const [a, b] = [at(i + way * 2), at(i + way * (reach + 2))]; return { a, along: unit(minus(b, a)) } }
  const [p, q] = [line(-1), line(1)], cross = p.along[0] * q.along[1] - p.along[1] * q.along[0]
  if (Math.abs(cross) < 0.2) return points[i]
  const [x, y] = minus(q.a, p.a), t = (x * q.along[1] - y * q.along[0]) / cross, meet = plus(p.a, p.along, t)
  return size(minus(meet, points[i])) < 1.6 ? meet : points[i]
}

/** `{ start, pieces }`, each piece `[end]` for a line or `[control, control, end]` for a curve. */
export const fitClosed = (points, allowed) => {
  const reach = Math.max(2, Math.min(5, Math.floor(points.length / 8)))
  const found = points.length >= 12 ? cornersOf(points, reach) : []
  const run = points.map((point) => point)
  for (const i of found) run[i] = sharpened(points, i, reach)
  const from = found[0] ?? 0, turned = [...run.slice(from), ...run.slice(0, from), run[from]]
  const stops = found.length ? [...found.map((i) => i - from), run.length] : [0, run.length]
  // Without corners the ends meet smoothly.
  const smooth = found.length ? null : unit(minus(run[Math.min(reach, run.length - 1)], run.at(-reach)))
  const pieces = stops.slice(1).flatMap((stop, k) => {
    let part = turned.slice(stops[k], stop + 1)
    // The points beside a corner are rounded off by the picture: the corner says where they were.
    if (found.length && part.length > 6) part = [part[0], ...part.slice(2, -2), part.at(-1)]
    return drawn(part, smooth ?? lookout(part, 0, 1, reach), smooth ? [-smooth[0], -smooth[1]] : lookout(part, part.length - 1, -1, reach), allowed, reach)
  })
  return { start: turned[0], pieces }
}
