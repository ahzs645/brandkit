// SVG transforms are affine. A logo seen in perspective needs the same
// texture coordinates as the 3D decal, including across curved door panels.
import svgpath from 'svgpath'

const round = (x) => Math.round(x * 100) / 100
const pt = ([x, y]) => round(x) + ',' + round(y)
const at = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const limit = (x) => Math.max(0, Math.min(1, x))

// Each vertex retains homogeneous clip coordinates until after interpolation.
// A grid limits the search on detailed meshes. Missing UVs (e.g. a cutout
// in a panel) are extended from a neighbour and clipped by the visibility mask.
export const uvProjection = (triangles, width, height) => {
  const n = Math.min(32, Math.ceil(Math.sqrt(triangles.length)))
  const cell = (x) => Math.min(n - 1, Math.floor(limit(x) * n))
  const grid = Array.from({ length: n * n }, () => [])
  let largest = null
  for (const [a, b, c] of triangles) {
    const u = b[4] - a[4],
      v = b[5] - a[5],
      p = c[4] - a[4],
      q = c[5] - a[5]
    const det = u * q - v * p
    if (Math.abs(det) < 1e-13) continue
    const t = { a, b, c, u, v, p, q, det }
    if (!largest || Math.abs(t.det) > Math.abs(largest.det)) largest = t
    const y1 = cell(Math.max(a[5], b[5], c[5])),
      x1 = cell(Math.max(a[4], b[4], c[4]))
    for (let y = cell(Math.min(a[5], b[5], c[5])); y <= y1; y++)
      for (let x = cell(Math.min(a[4], b[4], c[4])); x <= x1; x++) grid[y * n + x].push(t)
  }
  if (!largest) return null
  return (u, v) => {
    const candidates = grid[cell(v) * n + cell(u)]
    let best = Infinity,
      point
    for (const t of candidates.length ? candidates : [largest]) {
      const { a, b, c } = t
      const du = u - a[4],
        dv = v - a[5]
      const j = (du * t.q - dv * t.p) / t.det,
        k = (dv * t.u - du * t.v) / t.det,
        i = 1 - j - k
      const outside = Math.max(0, -i, -j, -k)
      const w = i * a[3] + j * b[3] + k * c[3]
      if (w <= 0) continue
      const z = (i * a[2] + j * b[2] + k * c[2]) / w
      const score = outside > 1e-5 ? 2 + outside : z
      if (score >= best) continue
      best = score
      point = [
        ((1 + (i * a[0] + j * b[0] + k * c[0]) / w) * width) / 2,
        ((1 - (i * a[1] + j * b[1] + k * c[1]) / w) * height) / 2
      ]
    }
    if (!point || point.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e6)) throw new Error('Outside projection')
    return point
  }
}

// Fit short quadratic curves to the warped source segments. Collinear
// segments stay lines, even with the nonuniform spacing of perspective.
const fit = (sample, a, b, level = 0) => {
  const m = sample(0.5),
    l = sample(0.25),
    r = sample(0.75)
  const delta = [b[0] - a[0], b[1] - a[1]],
    len = delta[0] ** 2 + delta[1] ** 2
  const lineDistance = (p) => distance(p, at(a, b, limit(((p[0] - a[0]) * delta[0] + (p[1] - a[1]) * delta[1]) / (len || 1))))
  if (level === 8 || [l, m, r].every((p) => lineDistance(p) < 0.07)) return 'L' + pt(b)
  const ctrl = [2 * m[0] - (a[0] + b[0]) / 2, 2 * m[1] - (a[1] + b[1]) / 2]
  const pred = (t) => at(at(a, ctrl, t), at(ctrl, b, t), t)
  if (distance(pred(0.25), l) < 0.095 && distance(pred(0.75), r) < 0.095) return 'Q' + pt(ctrl) + ' ' + pt(b)
  return fit((t) => sample(t * 0.5), a, m, level + 1) + fit((t) => sample(0.5 + t * 0.5), m, b, level + 1)
}

export const warpPath = (d, transform, project) => {
  const shape = svgpath(d).abs().unshort().unarc().transform(transform)
  if (shape.err) throw new Error('Invalid vector path')
  let out = '',
    pen,
    start
  shape.iterate(([command, ...args]) => {
    if (command === 'M') {
      start = pen = args
      out += 'M' + pt(project(...pen))
      return
    }
    const a = pen
    let b = args.slice(-2)
    if (command === 'Z') b = start
    if (command === 'H') b = [args[0], a[1]]
    if (command === 'V') b = [a[0], args[0]]
    const q = args.slice(0, 2),
      r = args.slice(2, 4)
    const sample = (t) => {
      if (command === 'C') {
        const centre = at(q, r, t)
        return project(...at(at(at(a, q, t), centre, t), at(centre, at(r, b, t), t), t))
      }
      if (command === 'Q') return project(...at(at(a, q, t), at(q, b, t), t))
      return project(...at(a, b, t))
    }
    out += fit(sample, project(...a), project(...b))
    if (command === 'Z') out += 'Z'
    pen = b
  })
  return out
}

const attr = (el, key, fallback = 0) => {
  const v = el.getAttribute(key)
  if (v === null) return fallback
  if (!Number.isFinite(Number(v))) throw new Error('Non-numeric SVG size')
  return Number(v)
}
const shapePath = (el) => {
  if (el.localName === 'path') return el.getAttribute('d')
  if (el.localName === 'polygon' || el.localName === 'polyline') return 'M' + el.getAttribute('points') + 'Z'
  if (el.localName === 'circle' || el.localName === 'ellipse') {
    const x = attr(el, 'cx'),
      y = attr(el, 'cy'),
      rx = attr(el, 'rx', attr(el, 'r')),
      ry = attr(el, 'ry', attr(el, 'r'))
    return `M${x - rx},${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0Z`
  }
  if (el.localName === 'rect') {
    const w = attr(el, 'width'),
      h = attr(el, 'height'),
      x = attr(el, 'x'),
      y = attr(el, 'y')
    const rx = Math.min(w / 2, attr(el, 'rx', attr(el, 'ry'))),
      ry = Math.min(h / 2, attr(el, 'ry', attr(el, 'rx')))
    if (!rx || !ry) return `M${x} ${y}h${w}v${h}h${-w}Z`
    const arc = `a${rx} ${ry} 0 0 1 `
    return `M${x + rx} ${y}H${x + w - rx}${arc}${rx} ${ry}V${y + h - ry}${arc}${-rx} ${ry}H${x + rx}${arc}${-rx} ${-ry}V${y + ry}${arc}${rx} ${-ry}Z`
  }
  throw new Error('Requires original texture')
}

const viewport = (node, root) => {
  const box = node
    .getAttribute('viewBox')
    ?.trim()
    .split(/[\s,]+/)
    .map(Number) ?? [0, 0, attr(node, 'width'), attr(node, 'height')]
  if (!box || box.length !== 4 || !(box[2] > 0 && box[3] > 0)) throw new Error('Missing viewBox')
  const [x, y, w, h] = box
  if (root) return `scale(${1 / w} ${1 / h}) translate(${-x} ${-y})`
  const width = attr(node, 'width', w),
    height = attr(node, 'height', h)
  const align = node.getAttribute('preserveAspectRatio') ?? 'xMidYMid meet'
  if (align === 'none')
    return `translate(${attr(node, 'x')} ${attr(node, 'y')}) scale(${width / w} ${height / h}) translate(${-x} ${-y})`
  if (align.includes('slice')) throw new Error('Requires viewport clipping')
  const s = Math.min(width / w, height / h)
  const dx = align.includes('xMin') ? 0 : align.includes('xMax') ? 1 : 0.5
  const dy = align.includes('YMin') ? 0 : align.includes('YMax') ? 1 : 0.5
  return `translate(${attr(node, 'x') + (width - w * s) * dx} ${attr(node, 'y') + (height - h * s) * dy}) scale(${s}) translate(${-x} ${-y})`
}

// Read only geometry and solid paint. Do not insert the uploaded DOM or its
// attributes in the export. Complex artwork uses the studio's rendered texture.
export const projectedArtwork = (url, project) => {
  if (!url?.startsWith('data:image/svg+xml;') || !project) return null
  try {
    const source = decodeURIComponent(url.slice(url.indexOf(',') + 1))
    const root = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement
    if (root.localName !== 'svg' || root.querySelector('style')) return null
    let out = ''
    const walk = (el, parent, fill, rule, opacity) => {
      if (['title', 'desc', 'metadata', 'defs'].includes(el.localName)) return
      // Inline solid paint is common in files saved by vector editors. Read
      // only the properties we can represent and never copy the style itself.
      const property = (key) => el.style?.getPropertyValue(key) || el.getAttribute(key)
      if (property('display') === 'none' || property('visibility') === 'hidden') return
      if (
        el.hasAttribute('style') &&
        Array.from(el.style).some(
          (key) => !['fill', 'fill-rule', 'fill-opacity', 'opacity', 'visibility', 'display', 'stroke'].includes(key)
        )
      )
        throw new Error('Complex style')
      if (
        ['mask', 'filter', 'clip-path'].some((key) => el.hasAttribute(key)) ||
        (property('stroke') && property('stroke') !== 'none')
      )
        throw new Error('Complex SVG')
      fill = property('fill') || fill
      if (!/^(?:#[\da-f]{3,8}|[a-z]+|rgba?\([\d.,%\s]+\))$/i.test(fill) || /^(?:currentcolor|inherit)$/i.test(fill))
        throw new Error('Complex paint')
      rule = property('fill-rule') ?? rule
      opacity *= Number(property('opacity') ?? 1) * Number(property('fill-opacity') ?? 1)
      if (!Number.isFinite(opacity)) throw new Error('Complex opacity')
      const transform =
        parent + ' ' + (el.getAttribute('transform') || '') + ' ' + (el.localName === 'svg' ? viewport(el, el === root) : '')
      if (['svg', 'g'].includes(el.localName)) {
        for (const child of el.children) walk(child, transform, fill, rule, opacity)
      } else if (fill !== 'none' && opacity > 0) {
        const d = warpPath(shapePath(el), transform, project)
        if (d)
          out += `<path fill="${fill}"${rule === 'evenodd' ? ' fill-rule="evenodd"' : ''}${opacity === 1 ? '' : ' opacity="' + limit(opacity) + '"'} d="${d}"/>`
      }
    }
    walk(root, '', '#000', 'nonzero', 1)
    return out
  } catch {
    return null
  }
}
