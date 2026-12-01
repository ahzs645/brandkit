// The Imagery tab's pixel work: cutting an image to a format, the brand treatments (pixelate,
// ordered dither, duotone) and where the logo sits on the result. Plain functions over
// `{ width, height, data }` (RGBA bytes, as a canvas's ImageData holds them), so Node's tests can
// check them without a browser and the view only moves pixels in and out of a canvas.

const clamp = (value, low, high) => Math.min(high, Math.max(low, value))
const channels = (hex) => {
  const value = String(hex ?? '').trim()
  const long = /^#[0-9a-f]{3}$/i.test(value) ? `#${[...value.slice(1)].map((c) => c + c).join('')}` : value
  return /^#[0-9a-f]{6}$/i.test(long) ? [1, 3, 5].map((at) => parseInt(long.slice(at, at + 2), 16)) : null
}
const hexOf = (rgb) => `#${rgb.map((value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0')).join('')}`.toUpperCase()

/** An empty image of the same size as `image`, its bytes a fresh copy when `copy` is set. */
const blank = (image, copy = false) => ({ width: image.width, height: image.height, data: copy ? new Uint8ClampedArray(image.data) : new Uint8ClampedArray(image.width * image.height * 4) })

/** How light a pixel looks, 0 to 1: Rec. 709 weights on the stored (sRGB) values. */
export const lightness = (r, g, b) => (2126 * r + 7152 * g + 722 * b) / 2550000

// --- Formats --------------------------------------------------------------------------------------

/**
 * The part of a `sw` × `sh` source that fills a `dw` × `dh` frame: the largest box of the frame's
 * shape, centred (a cover fit with a centre crop). `{ x, y, width, height }` in source pixels.
 */
export const coverCrop = (sw, sh, dw, dh) => {
  const wider = sw * dh > sh * dw
  const width = wider ? sh * dw / dh : sw, height = wider ? sh : sw * dh / dw
  return { x: (sw - width) / 2, y: (sh - height) / 2, width, height }
}

/**
 * The pixel size to make a format at: its own size, or scaled so its long side is `long`.
 * `{ width, height }`, whole pixels.
 */
export const outputSize = (format, long) => {
  if (!long) return { width: Math.round(format.width), height: Math.round(format.height) }
  const scale = long / Math.max(format.width, format.height)
  return { width: Math.max(1, Math.round(format.width * scale)), height: Math.max(1, Math.round(format.height * scale)) }
}

// --- Treatments -----------------------------------------------------------------------------------

/** A cell size in pixels for `across` cells along the image's long side, at least 1. */
export const cellSize = (image, across) => Math.max(1, Math.round(Math.max(image.width, image.height) / Math.max(1, across)))

/** Pixelate: each `size` × `size` block (from the top left) takes the average of its pixels. */
export const pixelate = (image, { size = 8 } = {}) => {
  const { width, height, data } = image
  const out = blank(image)
  const step = Math.max(1, Math.round(size))
  for (let by = 0; by < height; by += step) {
    for (let bx = 0; bx < width; bx += step) {
      const x1 = Math.min(width, bx + step), y1 = Math.min(height, by + step)
      let r = 0, g = 0, b = 0, a = 0, count = 0
      for (let y = by; y < y1; y++) for (let x = bx, at = (y * width + bx) * 4; x < x1; x++, at += 4) { r += data[at]; g += data[at + 1]; b += data[at + 2]; a += data[at + 3]; count++ }
      r /= count; g /= count; b /= count; a /= count
      for (let y = by; y < y1; y++) for (let x = bx, at = (y * width + bx) * 4; x < x1; x++, at += 4) { out.data[at] = r; out.data[at + 1] = g; out.data[at + 2] = b; out.data[at + 3] = a }
    }
  }
  return out
}

/**
 * The Bayer threshold matrix of side `n` (a power of two, 2 or more): every value from 0 to
 * n² − 1 once, spread so neighbouring thresholds are far apart.
 */
export const bayer = (n = 4) => {
  let matrix = [[0]]
  while (matrix.length < n) {
    const size = matrix.length
    matrix = Array.from({ length: size * 2 }, (_, y) => Array.from({ length: size * 2 }, (_, x) => 4 * matrix[y % size][x % size] + [[0, 2], [3, 1]][Math.floor(y / size)][Math.floor(x / size)]))
  }
  return matrix
}

/**
 * Ordered dither into two colours: the image is read in `size` × `size` cells (their average
 * lightness), and each cell is `colours[1]` (light) where it is lighter than its place in the
 * Bayer `matrix` (4 or 8), else `colours[0]` (dark). Alpha is kept.
 */
export const dither = (image, { matrix = 4, size = 1, colours = ['#000000', '#FFFFFF'] } = {}) => {
  const { width, height, data } = image
  const out = blank(image)
  const thresholds = bayer(matrix === 8 ? 8 : 4)
  const n = thresholds.length
  const step = Math.max(1, Math.round(size))
  const dark = channels(colours[0]) ?? [0, 0, 0], light = channels(colours[1]) ?? [255, 255, 255]
  const columns = Math.ceil(width / step), rows = Math.ceil(height / step)
  // Each cell's average lightness first, then every pixel takes its cell's colour.
  const cells = new Float32Array(columns * rows), counts = new Uint32Array(columns * rows)
  for (let y = 0; y < height; y++) {
    const row = Math.floor(y / step) * columns
    for (let x = 0, at = y * width * 4; x < width; x++, at += 4) { const cell = row + Math.floor(x / step); cells[cell] += lightness(data[at], data[at + 1], data[at + 2]); counts[cell]++ }
  }
  for (let y = 0; y < height; y++) {
    const cy = Math.floor(y / step)
    for (let x = 0, at = y * width * 4; x < width; x++, at += 4) {
      const cx = Math.floor(x / step), cell = cy * columns + cx
      const pick = cells[cell] / counts[cell] > (thresholds[cy % n][cx % n] + 0.5) / (n * n) ? light : dark
      out.data[at] = pick[0]; out.data[at + 1] = pick[1]; out.data[at + 2] = pick[2]; out.data[at + 3] = data[at + 3]
    }
  }
  return out
}

/** Duotone: each pixel's lightness mapped from `colours[0]` (shadows) to `colours[1]` (highlights). Alpha is kept. */
export const duotone = (image, { colours = ['#000000', '#FFFFFF'] } = {}) => {
  const { data } = image
  const out = blank(image)
  const dark = channels(colours[0]) ?? [0, 0, 0], light = channels(colours[1]) ?? [255, 255, 255]
  for (let at = 0; at < data.length; at += 4) {
    const t = lightness(data[at], data[at + 1], data[at + 2])
    out.data[at] = dark[0] + (light[0] - dark[0]) * t
    out.data[at + 1] = dark[1] + (light[1] - dark[1]) * t
    out.data[at + 2] = dark[2] + (light[2] - dark[2]) * t
    out.data[at + 3] = data[at + 3]
  }
  return out
}

/**
 * One treatment by id, with its settings given relative to the image so a preview and a large
 * export look alike: `blocks` (pixelate) and `dots` (dither) are cells along the long side.
 * `original` (or an unknown id) returns a copy.
 */
export const applyTreatment = (image, id, { blocks = 48, dots = 300, matrix = 4, colours } = {}) => {
  switch (id) {
    case 'pixelate': return pixelate(image, { size: cellSize(image, blocks) })
    case 'dither': return dither(image, { matrix, size: cellSize(image, dots), colours })
    case 'duotone': return duotone(image, { colours })
    default: return blank(image, true)
  }
}

// --- The logo on an image ---------------------------------------------------------------------------

export const LOGO_CORNERS = ['top-left', 'bottom-left']

/** The average colour of a box of an image, as #RRGGBB (transparent pixels count as they are stored). */
export const averageColour = (image, { x = 0, y = 0, width = image.width, height = image.height } = {}) => {
  const x0 = clamp(Math.floor(x), 0, image.width), y0 = clamp(Math.floor(y), 0, image.height)
  const x1 = clamp(Math.ceil(x + width), x0, image.width), y1 = clamp(Math.ceil(y + height), y0, image.height)
  let r = 0, g = 0, b = 0, count = 0
  for (let row = y0; row < y1; row++) for (let col = x0, at = (row * image.width + x0) * 4; col < x1; col++, at += 4) { r += image.data[at]; g += image.data[at + 1]; b += image.data[at + 2]; count++ }
  return count ? hexOf([r / count, g / count, b / count]) : '#000000'
}

/**
 * Where a logo of `aspect` (width ÷ height) goes on a `width` × `height` image: in the top-left or
 * bottom-left corner with the same padding from both edges (6% of the short side). It is `scale`
 * of the short side tall, and never wider than 45% of the image. `{ x, y, width, height, padding }`.
 */
export const logoPlacement = ({ width, height }, aspect, { corner = 'top-left', scale = 0.1 } = {}) => {
  const short = Math.min(width, height)
  const padding = Math.round(short * 0.06)
  let h = short * scale
  let w = h * (aspect > 0 ? aspect : 1)
  if (w > width * 0.45) { w = width * 0.45; h = w / (aspect > 0 ? aspect : 1) }
  return { x: padding, y: corner === 'bottom-left' ? height - padding - h : padding, width: w, height: h, padding }
}

/**
 * The corner a logo will stand on, before its shape is known: a box from the edge as wide as the
 * widest logo could be and as tall as a tall one, with the padding. Its average colour is the
 * ground the logo has to read against.
 */
export const cornerBox = ({ width, height }, { corner = 'top-left', scale = 0.1 } = {}) => {
  const short = Math.min(width, height)
  const h = short * (scale + 0.12)
  return { x: 0, y: corner === 'bottom-left' ? height - h : 0, width: width * 0.45 + short * 0.06, height: h }
}
