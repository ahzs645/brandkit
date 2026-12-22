// What a screen colour becomes in process inks on a given paper, and what those inks then look like.
// The sums are Little CMS's, as built for the web by lcms-wasm (https://github.com/mattdesl/lcms-wasm,
// MIT; ./lcms), from a printing profile: one of those in ./profiles, or the printer's own.

import { rgb } from '../engine/brand.js'

/**
 * Printing conditions that come with brandkit, made by the colord project and free of known
 * copyright (CC0). The North American ones are drawn from the characterization data of CGATS
 * technical reports TR 002 and TR 006 (NPES), which asks to be named as the source.
 */
export const PRINT_CONDITIONS = Object.freeze([
  { id: 'gracol-coated', label: 'Coated paper, North America', standard: 'GRACoL 2006, CGATS TR 006', file: 'GRACoL_TR006_coated.icc' },
  { id: 'fogra39-coated', label: 'Coated paper, Europe', standard: 'ISO Coated, FOGRA39', file: 'FOGRA39L_coated.icc' },
  { id: 'fogra47-uncoated', label: 'Uncoated paper', standard: 'ISO Uncoated, FOGRA47', file: 'FOGRA47L_uncoated.icc' },
  { id: 'snap-newsprint', label: 'Newsprint', standard: 'SNAP, CGATS TR 002', file: 'SNAP_TR002_newsprint.icc' }
])

const RADIANS = Math.PI / 180
/** How far apart two CIELAB colours look: CIEDE2000. Under 1 is not seen; over 5 is plain to see. */
export const deltaE = ([L1, a1, b1], [L2, a2, b2]) => {
  const c = (Math.hypot(a1, b1) + Math.hypot(a2, b2)) / 2, g = 0.5 * (1 - Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7)))
  const [p1, p2] = [a1 * (1 + g), a2 * (1 + g)], [C1, C2] = [Math.hypot(p1, b1), Math.hypot(p2, b2)]
  const hue = (b, a) => (a || b ? (Math.atan2(b, a) / RADIANS + 360) % 360 : 0), [h1, h2] = [hue(b1, p1), hue(b2, p2)]
  const turn = C1 * C2 ? ((h2 - h1 + 540) % 360) - 180 : 0
  const dL = L2 - L1, dC = C2 - C1, dH = 2 * Math.sqrt(C1 * C2) * Math.sin(turn / 2 * RADIANS)
  const L = (L1 + L2) / 2, C = (C1 + C2) / 2
  const H = C1 * C2 ? (Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : (h1 + h2 + (h1 + h2 < 360 ? 360 : -360)) / 2) : h1 + h2
  const T = 1 - 0.17 * Math.cos((H - 30) * RADIANS) + 0.24 * Math.cos(2 * H * RADIANS) + 0.32 * Math.cos((3 * H + 6) * RADIANS) - 0.2 * Math.cos((4 * H - 63) * RADIANS)
  const SL = 1 + 0.015 * (L - 50) ** 2 / Math.sqrt(20 + (L - 50) ** 2), SC = 1 + 0.045 * C, SH = 1 + 0.015 * C * T
  const RT = -2 * Math.sqrt(C ** 7 / (C ** 7 + 25 ** 7)) * Math.sin(60 * Math.exp(-(((H - 275) / 25) ** 2)) * RADIANS)
  return Math.sqrt((dL / SL) ** 2 + (dC / SC) ** 2 + (dH / SH) ** 2 + RT * (dC / SC) * (dH / SH))
}

/** What a difference means for someone choosing how to print. */
export const matchOf = (difference) => (difference < 2 ? { id: 'close', label: 'Close match' } : difference < 5 ? { id: 'near', label: 'Slight shift' } : { id: 'far', label: 'Prints differently' })

/** "C50 M0 Y100 K5", however it is spaced, as `[50, 0, 100, 5]`; null when it is no such recipe. */
export const inksOf = (recipe) => {
  const found = new Map(Array.from(String(recipe ?? '').matchAll(/([CMYK])\s*:?\s*(\d+(?:\.\d+)?)/gi), ([, ink, amount]) => [ink.toUpperCase(), Number(amount)]))
  if (found.size) return Array.from('CMYK', (ink) => Math.min(100, found.get(ink) ?? 0))
  const plain = String(recipe ?? '').match(/\d+(?:\.\d+)?/g)?.map(Number)
  return plain?.length === 4 && plain.every((value) => value <= 100) ? plain : null
}

/**
 * Reads a printing profile, its bytes, and answers for it:
 * `separate(hex)` gives `{ inks, ink, printed, difference }`, whole percentages of each ink, their
 * sum, how that looks on a screen and how far it is from the colour asked for; `proof(inks, hex)`
 * does so for a recipe already set. `lcms` is the module in ./lcms and `engine` an instance of it.
 */
export const printColours = ({ lcms, engine, profile }) => {
  const refuse = (message) => { throw new Error(message) }
  if (profile.length < 132 || String.fromCharCode(...profile.slice(36, 40)) !== 'acsp') refuse('This is not a colour profile. Choose the printer’s ICC or ICM file.')
  const press = engine.cmsOpenProfileFromMem(profile, profile.length)
  if (!press) refuse('This colour profile could not be read.')
  if (engine.cmsGetColorSpaceASCII(press) !== 'CMYK') { engine.cmsCloseProfile(press); refuse('This profile is not for CMYK printing. Ask the printer for theirs.') }
  const name = engine.cmsGetProfileInfoASCII(press, lcms.cmsInfoDescription, 'en', 'US').replace(/\0.*$/s, '').trim()
  const screen = engine.cmsCreate_sRGBProfile(), lab = engine.cmsCreateLab4Profile(null)
  const { TYPE_RGB_8: RGB, TYPE_CMYK_16: CMYK, TYPE_Lab_16: LAB, INTENT_RELATIVE_COLORIMETRIC: RELATIVE, cmsFLAGS_BLACKPOINTCOMPENSATION: BLACK } = lcms
  const links = { print: [screen, RGB, press, CMYK], show: [press, CMYK, screen, RGB], seen: [screen, RGB, lab, LAB], got: [press, CMYK, lab, LAB] }
  const through = Object.fromEntries(Object.entries(links).map(([key, link]) => [key, engine.cmsCreateTransform(...link, RELATIVE, BLACK) || refuse('This colour profile cannot be used for printing colours.')]))
  const run = (key, values) => Array.from(engine.cmsDoTransform(through[key], values, 1))
  const cielab = ([L, a, b]) => [L / 655.35, a / 257 - 128, b / 257 - 128]
  const proof = (inks, hex) => {
    const sixteen = Uint16Array.from(inks, (value) => Math.round(value * 655.35))
    return {
      inks, ink: Math.round(inks.reduce((sum, value) => sum + value, 0)), printed: '#' + run('show', sixteen).map((value) => value.toString(16).padStart(2, '0')).join('').toUpperCase(),
      difference: deltaE(cielab(run('seen', Uint8Array.from(rgb(hex).slice(0, 3)))), cielab(run('got', sixteen)))
    }
  }
  return {
    name, proof,
    separate: (hex) => proof(run('print', Uint8Array.from(rgb(hex).slice(0, 3))).map((value) => Math.round(value / 655.35)), hex),
    close: () => { Object.values(through).forEach((transform) => engine.cmsDeleteTransform(transform)); [press, screen, lab].forEach((item) => engine.cmsCloseProfile(item)) }
  }
}
