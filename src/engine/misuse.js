// What not to do with the logo, drawn from the brand's real logo rather than a stock picture: each
// misuse rule from guidelines.js becomes a framed tile (the logo on its own ground with the fault
// applied and a red cross in the corner), and the "how to use" examples put the logo on a
// photo-like ground made from the brand's colours, to show which pairing reads and which does not.
//
// Pure string SVG, no DOM, no filters: svg2pdf ignores filters, so every fault is drawn with
// geometry (a clip, an opacity, a transform, a second copy) and reads the same in SVG, PNG and PDF.
// The Logos tab, the brand guide's misuse page and the kit's guidelines/misuse/*.svg all use these.

import { lockup, svgDocument } from './artwork.js'
import { colour, contrast, logoOptions, luminance, paintOptions } from './brand.js'
import { escape, n } from './format.js'
import { misuseOf, misuseRule, shadesOf } from './guidelines.js'

export const MISUSE_TILE = { width: 480, height: 300 }

/** Each fault as one plain sentence, for captions and file titles. */
export const MISUSE_SENTENCES = {
  crop: 'Don’t crop the logo.',
  opacity: 'Don’t fade the logo.',
  recolour: 'Don’t recolour the logo.',
  distort: 'Don’t stretch or squash the logo.',
  effects: 'Don’t add effects to the logo.',
  rotate: 'Don’t rotate the logo.',
  outline: 'Don’t outline the logo.',
  gradient: 'Don’t put a gradient in the logo.',
  'low-contrast': 'Don’t let the logo fade into its ground.',
  busy: 'Don’t put the logo on a busy ground.',
  container: 'Don’t put the logo in a shape.',
  flip: 'Don’t mirror the logo.',
  rearrange: 'Don’t rearrange the logo.',
  retype: 'Don’t set the name in another typeface.'
}

/** The universal "wrong" mark, not a brand colour, so it reads the same in every brand's guide. */
export const CROSS_RED = '#D92D20'

const isHex6 = (value) => /^#[0-9a-f]{6}$/i.test(String(value ?? ''))
/** A colour reference (palette key, role or hex) as upper-case #RRGGBB, else `fallback`. */
export const hexOf = (brand, value, fallback) => (isHex6(colour(brand, value)) ? colour(brand, value).toUpperCase() : fallback)

/** A paint's colours as hex: one for a palette colour, each role's for a colourway. */
export const paintHexes = (brand, paint) => {
  if (!paint.colourway) return [hexOf(brand, paint.colour, null)].filter(Boolean)
  const spec = brand.colourways?.[paint.colourway] ?? {}
  return (spec.all ? [spec.all] : Object.values(spec.roles ?? {})).map((value) => hexOf(brand, value, null)).filter(Boolean)
}

/** How well a paint reads on a ground: its weakest part's contrast. */
export const paintContrast = (brand, paint, ground) => Math.min(...paintHexes(brand, paint).map((hex) => contrast(hex, ground)))

/** The logo as the guide shows it first: the brand's first logo in its first printable paint that is not a reverse. */
export const primaryLogo = (brand) => {
  const entry = logoOptions(brand)[0]
  if (!entry) return null
  const paints = paintOptions(brand).filter((item) => item.raster && paintHexes(brand, item).length)
  const paint = paints.find((item) => !/reverse|white|blind/i.test(item.id)) ?? paints[0]
  if (!paint) return null
  return { entry, paint, options: entry.signature ? { signature: entry.signature } : { family: entry.family, layout: entry.layout } }
}

/**
 * The ground the logo sits on in a tile: the paint's own ground for a colourway that names one,
 * else the first of paper, reverse, light and ink the logo reads on (contrast 3 or more).
 */
const groundFor = (brand, paint) => {
  if (paint.ground && isHex6(colour(brand, paint.ground))) return hexOf(brand, paint.ground)
  const candidates = ['paper', 'reverse', 'light', 'ink'].map((role) => hexOf(brand, role, null)).filter(Boolean)
  return candidates.find((hex) => paintContrast(brand, paint, hex) >= 3) ?? candidates[0] ?? '#FFFFFF'
}

/** The lockup in a paint: a palette colour or a colourway, or (`colour`) any colour at all. */
const drawLogo = (ctx, logo, { paint = logo.paint, colour: forced } = {}) => {
  if (forced) {
    // An off-brand colour on purpose: the logo policy (rightly) refuses it, so draw without it.
    const brand = { ...ctx.brand, logoPolicy: undefined }
    return lockup({ ...ctx, brand }, { ...logo.options, colour: forced })
  }
  return lockup(ctx, { ...logo.options, ...(paint.colourway ? { colourway: paint.colourway } : { colour: hexOf(ctx.brand, paint.colour, paint.colour) }) })
}

/** The art scaled to fit a w × h box centred on (cx, cy): `{ art, x, y, width, height, scale }`. */
const fit = (art, cx, cy, w, h) => {
  const scale = Math.min(w / art.width, h / art.height)
  const width = art.width * scale
  const height = art.height * scale
  const x = cx - width / 2
  const y = cy - height / 2
  return { art: `<g transform="translate(${n(x)} ${n(y)}) scale(${n(scale)})">${art.art}</g>`, x, y, width, height, scale }
}

/** A misuse demo's CSS transform as SVG, about (cx, cy): rotate(-14deg), scale(1.45, 0.8). */
export const svgTransform = (css, cx, cy) => {
  const rotate = /rotate\(\s*(-?[\d.]+)\s*deg\s*\)/.exec(css ?? '')
  if (rotate) return `rotate(${n(Number(rotate[1]))} ${n(cx)} ${n(cy)})`
  const scale = /scale\(\s*(-?[\d.]+)\s*(?:,\s*(-?[\d.]+)\s*)?\)/.exec(css ?? '')
  if (scale) return `translate(${n(cx)} ${n(cy)}) scale(${n(Number(scale[1]))} ${n(Number(scale[2] ?? scale[1]))}) translate(${n(-cx)} ${n(-cy)})`
  return null
}

/** The x and y offsets of a CSS drop-shadow(), else a default. */
const shadowOffset = (css) => {
  const match = /drop-shadow\(\s*(-?[\d.]+)px\s+(-?[\d.]+)px/.exec(css ?? '')
  return match ? [Number(match[1]), Number(match[2])] : [4, 6]
}

/** The red cross in a tile's top-right corner. */
const cross = (x, y, r = 16) => `<g transform="translate(${n(x)} ${n(y)})"><circle r="${n(r)}" fill="${CROSS_RED}"/>`
  + `<path d="M${n(-r * 0.36)} ${n(-r * 0.36)}L${n(r * 0.36)} ${n(r * 0.36)}M${n(r * 0.36)} ${n(-r * 0.36)}L${n(-r * 0.36)} ${n(r * 0.36)}" stroke="#FFFFFF" stroke-width="${n(r * 0.2)}" stroke-linecap="round"/></g>`

/**
 * One fault's tile art, `MISUSE_TILE` sized, for nesting (the guide) or wrapping (misuseExamples).
 * `prefix` keeps its clip ids apart from other tiles on the same page.
 */
export const misuseArt = (ctx, id, { prefix = 'misuse' } = {}) => {
  const { brand } = ctx
  const rule = misuseRule(id)
  const logo = primaryLogo(brand)
  if (!rule || !logo) return null
  const { width: W, height: H } = MISUSE_TILE
  const [cx, cy] = [W / 2, H / 2]
  let ground = groundFor(brand, logo.paint)
  const line = hexOf(brand, 'line', '#D9DCDF')
  const box = [300, 120]
  const placed = fit(drawLogo(ctx, logo), cx, cy, ...box)
  const clipId = `${prefix}-${id}-tile`
  let art
  if (id === 'crop') {
    // Only part of the logo, cut hard where the edge of a frame would cut it.
    const keep = rule.demo?.keep ?? 0.55
    const shown = placed.width * keep
    const shift = cx - shown / 2 - placed.x
    const cut = `${prefix}-${id}-cut`
    art = `<defs><clipPath id="${cut}" clipPathUnits="userSpaceOnUse"><rect x="${n(placed.x)}" y="${n(placed.y - 4)}" width="${n(shown)}" height="${n(placed.height + 8)}"/></clipPath></defs>`
      + `<g transform="translate(${n(shift)} 0)"><g clip-path="url(#${cut})">${placed.art}</g></g>`
  } else if (id === 'opacity') {
    art = `<g opacity="${n(rule.demo?.opacity ?? 0.35)}">${placed.art}</g>`
  } else if (id === 'recolour') {
    art = fit(drawLogo(ctx, logo, { colour: rule.demo?.colour ?? '#D6336C' }), cx, cy, ...box).art
  } else if (id === 'distort' || id === 'rotate') {
    art = `<g transform="${svgTransform(rule.demo?.transform ?? (id === 'rotate' ? 'rotate(-14deg)' : 'scale(1.45, 0.8)'), cx, cy)}">${placed.art}</g>`
  } else if (id === 'effects') {
    // A hard drop shadow (a dark copy, offset) and an outline in another brand colour.
    const [dx, dy] = shadowOffset(rule.demo?.filter)
    const shadow = fit(drawLogo(ctx, logo, { colour: '#000000' }), cx + dx, cy + dy, ...box).art
    const logoHex = paintHexes(brand, logo.paint)[0]
    const outline = ['primary', 'light', 'muted'].map((role) => hexOf(brand, role, null)).find((hex) => hex && hex !== logoHex && hex !== ground && contrast(hex, ground) >= 1.5) ?? '#FFD43B'
    art = `<g opacity="0.3">${shadow}</g><g stroke="${outline}" stroke-width="${n(6 / placed.scale)}" stroke-linejoin="round" paint-order="stroke">${placed.art}</g>`
  } else if (id === 'outline' || id === 'gradient') {
    // One flat stand-in colour, swapped for a stroke or a blend wherever the art is filled with it.
    const flat = '#0A0B0C'
    const hex = paintHexes(brand, logo.paint)[0]
    const drawn = fit(drawLogo(ctx, logo, { colour: flat }), cx, cy, ...box)
    const blend = `${prefix}-${id}-blend`
    const other = ['primary', 'light', 'muted'].map((role) => hexOf(brand, role, null)).find((entry) => entry && entry !== hex) ?? '#D6336C'
    art = id === 'outline'
      ? drawn.art.replaceAll(`fill="${flat}"`, `fill="none" stroke="${hex}" stroke-width="${n(1.6 / drawn.scale)}"`)
      : `<defs><linearGradient id="${blend}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hex}"/><stop offset="1" stop-color="${other === ground ? '#D6336C' : other}"/></linearGradient></defs>${drawn.art.replaceAll(`fill="${flat}"`, `fill="url(#${blend})"`)}`
  } else if (id === 'low-contrast') {
    // The ground is brought close to the logo's own colour.
    const [hex, ...others] = paintHexes(brand, logo.paint)
    ground = others.length ? hex : shadesOf(hex).filter((shade) => shade.hex.toUpperCase() !== hex && contrast(shade.hex, hex) < 1.9).at(luminance(hex) > 0.4 ? 0 : -1)?.hex ?? '#777777'
    art = placed.art
  } else if (id === 'busy') {
    const hexes = [...new Set([...['primary', 'light', 'muted', 'ink'].map((role) => hexOf(brand, role, null)).filter(Boolean), '#C8CCD0'])]
    art = Array.from({ length: 40 }, (_, index) => `<circle cx="${(index % 8) * 66 + 10}" cy="${Math.floor(index / 8) * 72 + (index % 2) * 22}" r="${18 + (index * 7) % 26}" fill="${hexes[index % hexes.length]}"/>`).join('') + placed.art
  } else if (id === 'container') {
    const fillHex = ['light', 'reverse', 'paper', 'ink'].map((role) => hexOf(brand, role, null)).find((hex) => hex && hex !== ground && paintContrast(brand, logo.paint, hex) >= 2) ?? '#D9DCDF'
    art = `<ellipse cx="${cx}" cy="${cy}" rx="205" ry="${n(Math.min(125, placed.height / 2 + 45))}" fill="${fillHex}" stroke="${paintHexes(brand, logo.paint)[0]}" stroke-width="4"/>${placed.art}`
  } else if (id === 'flip') {
    art = `<g transform="translate(${W} 0) scale(-1 1)">${placed.art}</g>`
  } else if (id === 'rearrange') {
    // The two halves change places; which parts they hold depends on the logo.
    const half = placed.width / 2
    const side = (key, from, by) => `<defs><clipPath id="${prefix}-${id}-${key}" clipPathUnits="userSpaceOnUse"><rect x="${n(from)}" y="${n(placed.y - 4)}" width="${n(half)}" height="${n(placed.height + 8)}"/></clipPath></defs><g transform="translate(${n(by)} ${key === 'a' ? 14 : -14})"><g clip-path="url(#${prefix}-${id}-${key})">${placed.art}</g></g>`
    art = side('a', placed.x, half + 8) + side('b', placed.x + half, -half - 8)
  } else if (id === 'retype') {
    const hex = paintHexes(brand, logo.paint)[0]
    const name = String(brand.name)
    const role = ['label', 'mono', 'body'].find((key) => brand.fonts?.[key] && ctx.fonts?.has?.(key))
    const size = role ? Math.min(64, 330 / Math.max(0.1, ctx.fonts.width(name, role, 1, 0))) : Math.min(64, 330 / (name.length * 0.52))
    art = role
      ? `<path d="${ctx.fonts.path(name, role, size, cx, cy + size * 0.3, 0, 'middle')}" fill="${hex}"/>`
      : `<text x="${cx}" y="${n(cy + size * 0.3)}" text-anchor="middle" font-family="Georgia, serif" font-size="${n(size)}" fill="${hex}">${escape(name)}</text>`
  } else art = placed.art
  return {
    width: W, height: H, ground,
    art: `<defs><clipPath id="${clipId}" clipPathUnits="userSpaceOnUse"><rect width="${W}" height="${H}"/></clipPath></defs>`
      + `<rect width="${W}" height="${H}" fill="${ground}"/><g clip-path="url(#${clipId})">${art}</g>`
      + `<rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="none" stroke="${line}"/>${cross(W - 30, 30)}`
  }
}

/** Whether the brand has misuse tiles to show: a logo that draws, and at least one rule (`misuseOf`). */
export const hasMisuse = (brand) => {
  const logo = primaryLogo(brand)
  if (!logo || !misuseOf(brand).length) return false
  try { return Boolean(drawLogo({ brand }, logo).art) } catch { return false }
}

/**
 * The misuse tiles for a brand: `[{ id, label, title, text, width, height, svg }]` in the brand's
 * order (`misuseOf`), or for `ids`. `label` is a sentence ("Don’t crop the logo."), `title` the
 * rule's short label, `text` its explanation. Empty when the brand has no logo to show.
 */
export const misuseExamples = (ctx, { ids } = {}) => {
  const rules = ids ? ids.map(misuseRule).filter(Boolean) : misuseOf(ctx.brand)
  if (!primaryLogo(ctx.brand)) return []
  return rules.map((rule) => {
    const tile = misuseArt(ctx, rule.id, { prefix: `misuse-${ctx.brand.id ?? 'brand'}` })
    const label = MISUSE_SENTENCES[rule.id] ?? `${rule.label}.`
    return { id: rule.id, label, title: rule.label, text: rule.text, width: tile.width, height: tile.height, svg: svgDocument(ctx, tile.width, tile.height, tile.art, `${ctx.brand.name}: ${label}`, { desc: rule.text }) }
  })
}

// --- How to use: the logo on a photograph ---------------------------------------------------------

export const PLACEMENT_CORNERS = ['top-left', 'bottom-left']
export const PLACEMENT = { width: 640, height: 400 }

/**
 * A photo-like ground from the brand's own primary colour: a dark one (its 700–900 shades) or a
 * light one (its 50–200 shades), with a soft highlight and a horizon so it reads as a picture.
 * `tone` is the average colour where the logo sits, for contrast.
 */
const photo = (brand, dark, prefix) => {
  const shades = shadesOf(hexOf(brand, 'primary', '#555555'))
  const at = (stop) => shades.find((item) => item.stop === stop)?.hex ?? (dark ? '#222222' : '#EEEEEE')
  const [sky, mid, land, glow] = dark ? [at(900), at(800), at(700), at(500)] : [at(50), at(100), at(200), '#FFFFFF']
  const { width: W, height: H } = PLACEMENT
  const art = `<defs><linearGradient id="${prefix}-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky}"/><stop offset="1" stop-color="${mid}"/></linearGradient>`
    + `<radialGradient id="${prefix}-glow" cx="0.72" cy="0.38" r="0.5"><stop offset="0" stop-color="${glow}" stop-opacity="0.75"/><stop offset="1" stop-color="${glow}" stop-opacity="0"/></radialGradient></defs>`
    + `<rect width="${W}" height="${H}" fill="url(#${prefix}-sky)"/><rect width="${W}" height="${H}" fill="url(#${prefix}-glow)"/>`
    + `<path d="M0 ${n(H * 0.68)}C${n(W * 0.22)} ${n(H * 0.6)} ${n(W * 0.42)} ${n(H * 0.74)} ${n(W * 0.66)} ${n(H * 0.66)}S${n(W * 0.92)} ${n(H * 0.6)} ${W} ${n(H * 0.64)}V${H}H0Z" fill="${land}"/>`
    + `<path d="M0 ${n(H * 0.84)}C${n(W * 0.3)} ${n(H * 0.78)} ${n(W * 0.6)} ${n(H * 0.9)} ${W} ${n(H * 0.82)}V${H}H0Z" fill="${dark ? at(900) : at(100)}" opacity="0.7"/>`
  return { art, tone: { top: sky, bottom: dark ? at(800) : at(200) } }
}

/**
 * The logo on a photo-like ground in `corner`: `{ id, tone, svg, logoHex, groundHex, ratio, paint }`.
 * `tone` is 'dark' or 'light'; `paint` a paintOptions entry, else the one that reads best.
 */
export const placementExample = (ctx, { corner = 'top-left', tone = 'dark', paint, id = tone } = {}) => {
  const { brand } = ctx
  const logo = primaryLogo(brand)
  if (!logo) return null
  const { width: W, height: H } = PLACEMENT
  const ground = photo(brand, tone === 'dark', `place-${id}`)
  const groundHex = corner === 'bottom-left' ? ground.tone.bottom : ground.tone.top
  const paints = paintOptions(brand).filter((item) => item.raster && paintHexes(brand, item).length)
  const chosen = paint ?? paints.reduce((best, item) => (paintContrast(brand, item, groundHex) > paintContrast(brand, best, groundHex) ? item : best), paints[0])
  const art = drawLogo(ctx, logo, { paint: chosen })
  // Under a third of the frame wide, with a margin of 6% of the width, in the chosen corner.
  const margin = W * 0.06
  const scale = Math.min((W * 0.3) / art.width, (H * 0.16) / art.height)
  const y = corner === 'bottom-left' ? H - margin - art.height * scale : margin
  const logoArt = `<g transform="translate(${n(margin)} ${n(y)}) scale(${n(scale)})">${art.art}</g>`
  const logoHex = paintHexes(brand, chosen)[0]
  return {
    id, tone, corner, paint: chosen, logoHex, groundHex, ratio: paintContrast(brand, chosen, groundHex),
    svg: svgDocument(ctx, W, H, ground.art + logoArt, `${brand.name} logo on a ${tone} photograph, ${corner.replace('-', ' ')}`)
  }
}

/**
 * The "how to use" set: the logo in the paint that reads best on a dark photograph (`good`), then
 * the two pairings to avoid, from the brand's own paints: its lightest on a light photograph
 * (`bright`) and its darkest on a dark one (`dark`). Each is a placementExample.
 */
export const placementExamples = (ctx, { corner = 'top-left' } = {}) => {
  const { brand } = ctx
  if (!primaryLogo(brand)) return []
  const paints = paintOptions(brand).filter((item) => item.raster && paintHexes(brand, item).length)
  const lightness = (item) => Math.max(...paintHexes(brand, item).map(luminance))
  const lightest = paints.reduce((best, item) => (lightness(item) > lightness(best) ? item : best), paints[0])
  const darkest = paints.reduce((best, item) => (lightness(item) < lightness(best) ? item : best), paints[0])
  return [
    { ...placementExample(ctx, { corner, tone: 'dark', id: 'good' }), good: true },
    { ...placementExample(ctx, { corner, tone: 'light', paint: lightest, id: 'bright' }), good: false },
    { ...placementExample(ctx, { corner, tone: 'dark', paint: darkest, id: 'dark' }), good: false }
  ]
}
