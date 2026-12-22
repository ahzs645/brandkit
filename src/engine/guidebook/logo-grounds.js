// Which grounds a brand's logo can sit on: its colourways differ, and some brands have no version for
// a dark or a light one.
import { colour, contrast, paintOptions } from '../brand.js'
import { logoPaintOn } from './kit.js'

const HEX = /^#[0-9a-f]{6}$/i

const hexesOf = (brand, paint) => {
  const spec = brand.colourways?.[paint?.colourway]
  const parts = spec ? (spec.all ? [spec.all] : Object.values(spec.roles ?? {})) : [paint?.colour]
  return parts.map((part) => colour(brand, part)).filter((hex) => HEX.test(hex ?? ''))
}

/** True when the version of the logo that would be drawn on `ground` stands out from it. */
export const logoReads = ({ brand }, ground) => {
  const hex = colour(brand, ground)
  return Math.max(0, ...hexesOf(brand, logoPaintOn(brand, hex)).map((tone) => contrast(tone, hex))) >= 3
}

/** The first of `grounds` that carries the logo, else the paper. */
export const logoGround = (book, ...grounds) => grounds.find((ground) => logoReads(book, ground)) ?? 'paper'

/** `tint` when the logo keeps the version it has on the paper there, else the paper itself. */
export const logoTint = ({ brand }, tint) => (logoPaintOn(brand, colour(brand, tint))?.id === logoPaintOn(brand, colour(brand, 'paper'))?.id ? tint : 'paper')

/** Every palette colour with each version of the logo that may sit on it. */
export const logoTiles = ({ brand, palette }) => {
  const paints = paintOptions(brand).filter((paint) => paint.raster)
  const reads = (paint, hex) => {
    const hexes = hexesOf(brand, paint)
    return colour(brand, paint.ground)?.toUpperCase() === hex || (hexes.length > 0 && hexes.every((tone) => contrast(tone, hex) >= 3))
  }
  return palette.flatMap((ground) => paints.filter((paint) => reads(paint, ground.hex)).map((paint) => ({ ground: ground.hex, paint: paint.id })))
}
