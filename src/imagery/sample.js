// The picture the Imagery tab shows before anyone chooses one: a soft landscape in the brand's
// own colours, with its first pattern laid faintly over the sky. It has light, shade and gradients
// on purpose, so every treatment shows what it does to a real photograph's range of tones.

import { pattern } from '../engine/artwork.js'
import { colour, luminance } from '../engine/brand.js'
import { brandColours, mix } from '../mockups/vehicle-artwork.js'

export const SAMPLE_SIZE = Object.freeze({ width: 2400, height: 1600 })

const hex6 = (value) => (/^#[0-9a-f]{6}$/i.test(value ?? '') ? value.toLowerCase() : null)
const dataUrl = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`

/** The brand's first pattern that draws, `{ svg, width, height }`, or null. */
const firstPattern = (brand, fonts) => {
  for (const spec of brand.patterns ?? []) {
    if (!spec?.id || !(spec.width > 0 && spec.height > 0)) continue
    try { return { svg: pattern({ brand, fonts }, spec), width: spec.width, height: spec.height } } catch { /* the next one */ }
  }
  return null
}

/** The pattern over the sky, scaled to cover it and centred (placed by hand: not every renderer slices a nested SVG). */
const patternLayer = (art, width, height) => {
  const scale = Math.max(width / art.width, height / art.height)
  const [w, h] = [art.width * scale, art.height * scale]
  return `<image href="${dataUrl(art.svg)}" x="${(width - w) / 2}" y="${(height - h) / 2}" width="${w}" height="${h}" opacity="0.16"/>`
}

/** The sample as an SVG document, `SAMPLE_SIZE` unless given. */
export const sampleSvg = (brand, fonts, { width = SAMPLE_SIZE.width, height = SAMPLE_SIZE.height } = {}) => {
  const colours = brandColours(brand)
  const primary = hex6(colour(brand, 'primary')) ?? colours[0] ?? '#2f6fde'
  const byLight = [...colours].sort((a, b) => luminance(a) - luminance(b))
  const dark = mix(byLight[0] ?? '#16181c', '#000000', 0.25)
  const light = byLight.at(-1) ?? '#ffffff'
  const sky = [mix(light, '#ffffff', 0.35), mix(primary, light, 0.55)]
  const art = firstPattern(brand, fonts)
  const w = width, h = height
  const hill = (top, peak, fill) => `<path fill="${fill}" d="M0 ${h * top} C ${w * 0.22} ${h * (top - peak)}, ${w * 0.4} ${h * (top - peak * 0.2)}, ${w * 0.58} ${h * (top - peak * 0.7)} S ${w * 0.86} ${h * (top + peak * 0.3)}, ${w} ${h * (top - peak * 0.5)} V ${h} H 0 Z"/>`
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">`
    + '<defs>'
    + `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[1]}"/><stop offset="0.62" stop-color="${sky[0]}"/></linearGradient>`
    + `<radialGradient id="sun" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#ffffff"/><stop offset="0.35" stop-color="${mix(light, '#ffffff', 0.6)}"/><stop offset="1" stop-color="${mix(light, '#ffffff', 0.6)}" stop-opacity="0"/></radialGradient>`
    + `<linearGradient id="far" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${mix(primary, light, 0.6)}"/><stop offset="1" stop-color="${mix(primary, light, 0.3)}"/></linearGradient>`
    + `<linearGradient id="mid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${primary}"/><stop offset="1" stop-color="${mix(primary, dark, 0.55)}"/></linearGradient>`
    + `<linearGradient id="near" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${mix(dark, primary, 0.3)}"/><stop offset="1" stop-color="${dark}"/></linearGradient>`
    + '</defs>'
    + `<rect width="${w}" height="${h}" fill="url(#sky)"/>`
    + (art ? patternLayer(art, w, h * 0.7) : '')
    + `<circle cx="${w * 0.7}" cy="${h * 0.34}" r="${h * 0.3}" fill="url(#sun)"/>`
    + hill(0.6, 0.16, 'url(#far)') + hill(0.76, 0.22, 'url(#mid)') + hill(0.92, 0.14, 'url(#near)')
    + '</svg>'
}
