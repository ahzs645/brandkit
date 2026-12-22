// Where each printed piece sits on the film, so that a job takes as little of it as it can. After
// SVGnest (https://github.com/Jack000/SVGnest, MIT): where one outline may stand beside another is
// their no-fit polygon, pieces go in one after the other at the lowest free place, and the order
// and the way round are then changed again and again, keeping what comes out shorter. Written for a
// roll rather than a sheet, and with a fixed start to its random numbers: the same pieces always
// give the same layout. Polygons are added and subtracted by Clipper (clipper-lib, BSL-1.0).
// Millimetres; x runs across the film from its left edge, y along it. Outlines are `[[x, y], …]`.

import ClipperLib from 'clipper-lib'

const { Clipper, ClipperOffset, ClipType, PolyType, PolyFillType, JoinType, EndType } = ClipperLib
const UNIT = 100
/** The corners a piece is fitted by. More would hardly fit closer, and take far longer. */
const CORNERS = 28
/** How much a search may do, in corners compared: a few seconds. Counted, not timed, so that every computer gives the same layout. */
const WORK = 5e6
const to = (points) => points.map(([x, y]) => ({ X: Math.round(x * UNIT), Y: Math.round(y * UNIT) }))
const from = (path) => path.map(({ X, Y }) => [X / UNIT, Y / UNIT])
const run = (type, subject, clip = []) => {
  const clipper = new Clipper(), out = []
  if (subject.length) clipper.AddPaths(subject, PolyType.ptSubject, true)
  if (clip.length) clipper.AddPaths(clip, PolyType.ptClip, true)
  clipper.Execute(type, out, PolyFillType.pftNonZero, PolyFillType.pftNonZero)
  return out
}
const solid = (paths) => paths.filter((path) => Clipper.Orientation(path))
/** Paths grown (or, below zero, shrunk) by a distance in units, their holes filled. */
const grown = (paths, distance, join = JoinType.jtRound) => {
  const offset = new ClipperOffset(2, 0.5 * UNIT), out = []
  offset.AddPaths(paths, join, EndType.etClosedPolygon)
  offset.Execute(out, distance)
  return solid(out)
}
const hull = (points) => {
  const sorted = [...points].sort((a, b) => a.X - b.X || a.Y - b.Y)
  const half = (list) => list.reduce((kept, p) => {
    while (kept.length > 1 && (kept.at(-1).X - kept.at(-2).X) * (p.Y - kept.at(-2).Y) - (kept.at(-1).Y - kept.at(-2).Y) * (p.X - kept.at(-2).X) <= 0) kept.pop()
    kept.push(p)
    return kept
  }, [])
  return [...half(sorted).slice(0, -1), ...half(sorted.reverse()).slice(0, -1)]
}
/** Fewer corners, none of them further than `slack` from the outline (Douglas and Peucker). */
const simpler = (path, slack) => {
  const keep = new Set([0, path.length - 1])
  const walk = (a, b) => {
    const dx = path[b].X - path[a].X, dy = path[b].Y - path[a].Y, length = Math.hypot(dx, dy)
    let far = slack, at = 0
    for (let i = a + 1; i < b; i++) {
      const away = length ? Math.abs((path[i].X - path[a].X) * dy - (path[i].Y - path[a].Y) * dx) / length : Math.hypot(path[i].X - path[a].X, path[i].Y - path[a].Y)
      if (away > far) { far = away; at = i }
    }
    if (at) { keep.add(at); walk(a, at); walk(at, b) }
  }
  // Two far corners split the ring, so neither half begins and ends in one place.
  let half = 0
  path.forEach((p, i) => { if (Math.hypot(p.X - path[0].X, p.Y - path[0].Y) > Math.hypot(path[half].X - path[0].X, path[half].Y - path[0].Y)) half = i })
  if (!half) return path
  keep.add(half)
  walk(0, half); walk(half, path.length - 1)
  return path.filter((_, i) => keep.has(i))
}

/**
 * The line a mark is cut along: once round everything in it, `edge` outside the artwork, bridging the
 * gaps between its letters. `pixels` is its picture (`{ data, width, height }`, RGBA), `width` and
 * `height` its size. The outline is in the coordinates of the piece, artwork and edge together.
 */
export const cutOutline = (pixels, { width, height, edge }) => {
  const box = [[0, 0], [width + edge * 2, 0], [width + edge * 2, height + edge * 2], [0, height + edge * 2]]
  const [sx, sy] = [width / pixels.width, height / pixels.height], rows = []
  for (let y = 0; y < pixels.height; y++) for (let x = 0, start = -1; x <= pixels.width; x++) {
    const inked = x < pixels.width && pixels.data[(y * pixels.width + x) * 4 + 3] > 12
    if (inked && start < 0) start = x
    // Lapped a hair, so that rows join.
    if (!inked && start >= 0) { rows.push(to([[start * sx + edge, y * sy + edge], [x * sx + edge, y * sy + edge], [x * sx + edge, (y + 1) * sy + edge + 0.02], [start * sx + edge, (y + 1) * sy + edge + 0.02]])); start = -1 }
  }
  if (!rows.length) return box
  const ink = solid(run(ClipType.ctUnion, rows)), slack = Math.max(0.5, Math.min(width, height) * 0.012)
  const bridge = Math.max(edge, Math.min(width, height) * 0.25) * UNIT
  // The slack is given first and taken back by the simpler line, which so never comes nearer than the edge.
  const away = (edge + slack) * UNIT
  let outline = grown(grown(ink, bridge), away - bridge)
  if (outline.length !== 1) outline = grown([hull(ink.flat())], away)
  const inside = solid(run(ClipType.ctIntersection, [simpler(outline[0], slack * UNIT)], [to(box)]))
  return inside.length === 1 ? from(inside[0]) : box
}

const quarter = (path, turns) => path.map(({ X, Y }) => [{ X, Y }, { X: -Y, Y: X }, { X: -X, Y: -Y }, { X: Y, Y: -X }][turns])
const boundsOf = (path) => path.reduce((b, { X, Y }) => ({ x1: Math.min(b.x1, X), y1: Math.min(b.y1, Y), x2: Math.max(b.x2, X), y2: Math.max(b.y2, Y) }), { x1: Infinity, y1: Infinity, x2: -Infinity, y2: -Infinity })
const randomFrom = (seed) => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const FREE = 4

/**
 * Lays `pieces` (`[{ outline }]`) on film `width` wide, `gap` apart, `sets` times over. Gives
 * `{ placed: [{ piece, set, x, y, turn }], length, used }`: each outline turned clockwise by `turn`
 * degrees round its own 0,0 and moved there, the film it takes, and the share of it they cover.
 * `null` when a piece is wider than the film whichever way round, or when `signal` is stopped.
 */
export const nestFilm = async (pieces, { width, gap = 0, sets = 1, signal } = {}) => {
  if (!pieces.length) return { placed: [], length: 0, used: 0 }
  // Half the gap goes round every piece; the edges of the film need none.
  const half = gap / 2 * UNIT, across = width * UNIT
  // The furthest any of those lines stands off its piece.
  let reach = 0
  const shapes = pieces.map(({ outline }) => {
    const path = to(outline), solidPath = Clipper.Orientation(path) ? path : [...path].reverse()
    // What the others keep clear of: the outline and half the gap, by a simpler line no nearer than that.
    let own = solidPath
    for (const slack of [0, 0.5, 1, 2, 4, 8, 16, 32]) {
      const away = half + slack * UNIT
      if (away) own = grown([solidPath], away, JoinType.jtMiter)[0]
      if (slack) own = simpler(own, slack * UNIT)
      if (own.length <= CORNERS) break
    }
    reach = Math.max(reach, Math.ceil(boundsOf(own).y2 - boundsOf(solidPath).y2), Math.ceil(boundsOf(own).x2 - boundsOf(solidPath).x2), Math.ceil(boundsOf(solidPath).y1 - boundsOf(own).y1), Math.ceil(boundsOf(solidPath).x1 - boundsOf(own).x1))
    const ways = [0, 1, 2, 3].map((turns) => { const turned = quarter(own, turns); return { path: turned, box: boundsOf(quarter(solidPath, turns)) } })
    return { ways, area: Math.abs(Clipper.Area(solidPath)), fits: [0, 1, 2, 3].filter((turns) => ways[turns].box.x2 - ways[turns].box.x1 <= across + 2) }
  })
  if (shapes.some(({ fits }) => !fits.length)) return null
  const known = new Map()
  let work = 0
  /** Where the second piece's 0,0 may not be while the first stands at 0,0. Turning both turns the answer. */
  const barred = (a, ta, b, tb) => {
    const key = `${a}|${ta}|${b}|${tb}`
    if (!known.has(key)) {
      const turn = (tb - ta + 4) % 4
      let paths
      // Asked the other way about, the answer is the same one turned half round.
      if (a > b) paths = barred(b, tb, a, ta).map(({ path }) => quarter(path, 2))
      else if (ta) paths = barred(a, 0, b, turn).map(({ path }) => quarter(path, ta))
      else {
        const [still, moved] = [shapes[a].ways[0].path, shapes[b].ways[turn].path]
        work += still.length * moved.length * 40
        paths = solid(run(ClipType.ctUnion, Clipper.MinkowskiSum(quarter(moved, 2), still, true)))
      }
      known.set(key, paths.map((path) => ({ path, box: boundsOf(path) })))
    }
    return known.get(key)
  }
  let last = Date.now()
  const rest = async () => { if (Date.now() - last > 24) { await new Promise((done) => setTimeout(done)); last = Date.now() } }

  /** Every piece in turn at the lowest free place, then the leftmost. */
  const lay = async (genes) => {
    const placed = [], lowest = new Map()
    let end = 0, settled = 0
    for (const { shape, turn } of genes) {
      let best = null
      const { fits } = shapes[shape]
      for (const way of fits.includes(turn) ? [turn] : fits) {
        const { box } = shapes[shape].ways[way], key = shape * 4 + way
        // Film only fills up: a piece never fits lower than it did the last time it was tried.
        const [x1, x2, y1, y2] = [-box.x1 - 1, across - box.x2 + 1, lowest.get(key) ?? -box.y1, end + reach * 2 + 2 - box.y1]
        const taken = placed.flatMap((other) => barred(other.shape, other.way, shape, way).filter((bar) => bar.box.y2 + other.y >= y1 && bar.box.y1 + other.y <= y2).map((bar) => bar.path.map(({ X, Y }) => ({ X: X + other.x, Y: Y + other.y }))))
        work += taken.reduce((sum, path) => sum + path.length, 20)
        const free = run(ClipType.ctDifference, [[{ X: x1, Y: y1 }, { X: x2, Y: y1 }, { X: x2, Y: y2 }, { X: x1, Y: y2 }]], taken)
        let low = y2
        for (const path of free) for (const { X, Y } of path) {
          const top = Y + box.y2
          low = Math.min(low, Y)
          if (!best || top < best.top - 1 || (top <= best.top + 1 && X + box.x1 < best.left)) best = { x: X, y: Y, way, top, left: X + box.x1 }
        }
        lowest.set(key, Math.max(y1, low - 1))
        await rest()
        if (signal?.aborted) return null
      }
      placed.push({ shape, way: best.way, x: best.x, y: best.y })
      end = Math.max(end, best.top)
      settled += best.top
    }
    return { placed, end, settled }
  }

  const all = shapes.flatMap((_, shape) => Array.from({ length: sets }, () => ({ shape, turn: FREE })))
  const size = (key) => ({ shape }) => key(shapes[shape].ways[0].box, shapes[shape])
  const orders = [size((box) => Math.max(box.x2 - box.x1, box.y2 - box.y1)), size((_, { area }) => area), size((box) => Math.min(box.x2 - box.x1, box.y2 - box.y1))]
    .map((key) => [...all].sort((a, b) => key(b) - key(a)))
  const better = (a, b) => !b || a.end < b.end - 1 || (a.end <= b.end + 1 && a.settled < b.settled)
  let best = null, genes = orders[0]
  for (const order of orders) {
    if (best && work > WORK) break
    const tried = await lay(order)
    if (!tried) return null
    if (better(tried, best)) { best = tried; genes = order }
  }
  const cover = shapes.reduce((sum, { area }) => sum + area, 0) * sets
  const random = randomFrom(7), any = (count) => Math.floor(random() * count)
  // Fewer tries for a big job, which takes longer each time and has more room to be good already.
  const tries = all.length < 2 ? 0 : Math.max(6, Math.min(400, Math.round(20000 / all.length ** 1.6)))
  for (let i = 0; i < tries && work < WORK && best.end > cover / (width * UNIT) * 1.02; i++) {
    const next = [...genes]
    for (let changes = 1 + any(2); changes--;) {
      const a = any(next.length)
      if (random() < 0.6) { const b = any(next.length); [next[a], next[b]] = [next[b], next[a]] }
      else { const ways = [...shapes[next[a].shape].fits, FREE]; next[a] = { ...next[a], turn: ways[any(ways.length)] } }
    }
    const tried = await lay(next)
    if (!tried) return null
    if (!better(best, tried)) { best = tried; genes = next }
  }
  const length = best.end / UNIT, count = new Map()
  return {
    length, used: cover / UNIT / UNIT / (length * width),
    placed: best.placed.map(({ shape, way, x, y }) => { const set = count.get(shape) ?? 0; count.set(shape, set + 1); return { piece: shape, set, x: x / UNIT, y: y / UNIT, turn: way * 90 } })
  }
}
