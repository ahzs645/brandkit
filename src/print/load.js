// The browser's way to print-colour.js: its engine and profiles are fetched when they are first asked for.
import { PRINT_CONDITIONS, printColours } from './print-colour.js'

const FILES = {
  'gracol-coated': new URL('./profiles/GRACoL_TR006_coated.icc', import.meta.url).href,
  'fogra39-coated': new URL('./profiles/FOGRA39L_coated.icc', import.meta.url).href,
  'fogra47-uncoated': new URL('./profiles/FOGRA47L_uncoated.icc', import.meta.url).href,
  'snap-newsprint': new URL('./profiles/SNAP_TR002_newsprint.icc', import.meta.url).href
}
const WASM = new URL('./lcms/lcms.wasm', import.meta.url).href

let engine = null
const start = () => {
  engine ??= import('./lcms/lcms.min.js').then(async (lcms) => ({ lcms, engine: await lcms.instantiate({ locateFile: () => WASM }) }))
  // A failed start, offline for one, is tried again next time.
  engine.catch(() => { engine = null })
  return engine
}

/** Colours for a condition's id, or for the bytes of a printer's own profile. */
export const loadPrintColours = async (from) => {
  const bytes = typeof from !== 'string' ? from : await fetch(FILES[from]).then(async (response) => {
    if (!response.ok) throw new Error('The printing profile could not be loaded.')
    return new Uint8Array(await response.arrayBuffer())
  })
  return printColours({ ...await start(), profile: bytes })
}
export { PRINT_CONDITIONS }
