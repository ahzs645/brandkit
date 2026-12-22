// How much of a drawing can be seen on a ground. Artwork that carries its own colours (a supplied
// white logo) is the same file on every ground, so the page measures the drawing itself.

const EDGE = 96
// Under this contrast a shape and its ground read as one colour. Brand tints (a gold or a pale green
// on white) sit above it.
const LOST = 1.3

const channel = (value) => { const v = value / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }
const luminance = (r, g, b) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b)

/** The share of the drawn pixels that stand out from the ground, given RGBA pixels and `[r, g, b]`. */
export const shareAbove = (pixels, ground, least = LOST) => {
  const back = luminance(...ground)
  let drawn = 0
  let seen = 0
  for (let at = 0; at < pixels.length; at += 4) {
    if (pixels[at + 3] < 128) continue
    drawn += 1
    const front = luminance(pixels[at], pixels[at + 1], pixels[at + 2])
    if ((Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05) >= least) seen += 1
  }
  return drawn ? seen / drawn : 1
}

/** That share for an SVG on a CSS colour; 1 wherever it cannot be measured, so nothing is flagged by mistake. */
export const visibleShare = async (svg, ground) => {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    const scale = EDGE / Math.max(image.naturalWidth, image.naturalHeight, 1)
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d', { willReadFrequently: true })
    context.fillStyle = ground
    context.fillRect(0, 0, 1, 1)
    const back = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3)
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return shareAbove(context.getImageData(0, 0, canvas.width, canvas.height).data, back)
  } catch {
    return 1
  } finally {
    URL.revokeObjectURL(url)
  }
}
