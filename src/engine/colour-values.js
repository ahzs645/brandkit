// A colour as printers and screens name it. Shared by the Colour tab and the guidebook.
import { rgb } from './brand.js'

/**
 * A screen colour converted to process CMYK the simple way, in whole percentages. It is a starting
 * point for a printer, not a press match: a brand's own recipe (`print.cmyk`) always wins.
 */
export const cmykOf = (hex) => {
  const [r, g, b] = (rgb(hex) ?? [0, 0, 0]).map((value) => value / 255)
  const k = 1 - Math.max(r, g, b)
  if (k >= 1) return [0, 0, 0, 100]
  return [r, g, b].map((value) => Math.round(((1 - value - k) / (1 - k)) * 100)).concat(Math.round(k * 100))
}

export const cmykLabel = ([c, m, y, k]) => [['C', c], ['M', m], ['Y', y], ['K', k]].filter(([, value]) => value).map(([letter, value]) => `${letter}${value}`).join(' ') || 'C0 M0 Y0 K0'

/** What the brand gives for printing a colour: its Pantone, RAL (paint) and CMYK, or a converted CMYK marked as such. */
export const printValues = (brand, key, hex) => {
  const pantone = brand.print?.pantone?.[key]
  const cmyk = brand.print?.cmyk?.[key]
  const ral = brand.print?.ral?.[key]
  return { ral: ral ? String(ral).replace(/^RAL\s+/i, '') : null, pantone: pantone ? `Pantone ${pantone}` : null, cmyk: cmyk ?? cmykLabel(cmykOf(hex)), converted: !cmyk }
}
