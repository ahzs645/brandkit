// How a colour looks to people whose eyes tell fewer colours apart, and which of a brand's colours
// then run together. The matrices are Machado, Oliveira and Fernandes (2009), "A physiologically-based
// model for simulation of color vision deficiency", at full strength, applied to linear light.

import { rgb } from './brand.js'

export const COLOUR_VISION = Object.freeze([
  { id: 'protan', label: 'Red-blind', name: 'Protanopia', matrix: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998] },
  { id: 'deutan', label: 'Green-blind', name: 'Deuteranopia', matrix: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881] },
  { id: 'tritan', label: 'Blue-blind', name: 'Tritanopia', matrix: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039] },
  { id: 'grey', label: 'No colour', name: 'Achromatopsia', matrix: [0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722, 0.2126, 0.7152, 0.0722] }
])

const linear = (value) => { const c = value / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4 }
const encoded = (value) => { const c = Math.min(1, Math.max(0, value)); return Math.round(255 * (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055)) }

/** A colour as someone with this kind of sight sees it. */
export const seenAs = (hex, id) => {
  const kind = COLOUR_VISION.find((entry) => entry.id === id)
  const values = rgb(hex)
  if (!kind || !values) return hex
  const light = values.slice(0, 3).map(linear)
  const out = [0, 3, 6].map((row) => encoded(light.reduce((sum, value, i) => sum + kind.matrix[row + i] * value, 0)))
  return '#' + out.map((value) => value.toString(16).padStart(2, '0')).join('').toUpperCase()
}

const oklab = (hex) => {
  const [r, g, b] = rgb(hex).slice(0, 3).map(linear)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}
/** How far apart two colours look, in OKLab: 0 is the same, black and white are 1. */
export const colourDistance = (a, b) => { const [p, q] = [oklab(a), oklab(b)]; return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) }

const pairsOf = (entries) => entries.flatMap((a, i) => entries.slice(i + 1).map((b) => [a, b]))
/** Pairs of `[{ hex }]` that are close for everybody, such as white and an off-white. */
export const closePairs = (entries) => pairsOf(entries).filter(([a, b]) => colourDistance(a.hex, b.hex) < 0.04)
/** Pairs most people tell apart, but that come close together with this kind of sight. */
export const mergedPairs = (entries, id) => pairsOf(entries).filter(([a, b]) => {
  const [most, seen] = [colourDistance(a.hex, b.hex), colourDistance(seenAs(a.hex, id), seenAs(b.hex, id))]
  return most >= 0.09 && seen < 0.08 && seen < most * 0.7
})
