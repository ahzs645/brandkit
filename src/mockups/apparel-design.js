// A brand's own clothing designs (`brand.apparel.designs`): which garment, its colour, and what
// is printed or stitched where, as data in brand.json. The garments are brandkit's
// (apparel-layout.js); a design only says what goes on one, the same way `vehicles.liveries`
// does for the vehicles and `devices.mockups` for the devices. The Clothing tab lists a brand's
// designs under Brand designs and opens a new draft on the first; this module checks them and
// turns one into a mockup.
//
//   "apparel": { "designs": [{
//     "id": "staff-hoodie", "label": "Staff hoodie", "description": "…",
//     "product": "zip-hoodie", "colour": "primary", "size": "M", "backdrop": "studio",
//     "layers": [
//       { "name": "Chest", "logo": "symbol/white", "area": "left-chest", "method": "embroidery", "width": 70 },
//       { "name": "Back", "area": "back", "width": 240, "y": -20 }
//     ]
//   }] }
//
// `colour` is a colour key or role of the brand, or #rrggbb. Each layer names an `area` of the
// garment, a `width` in millimetres and optionally `x`, `y` (mm from the area's centre) and
// `rotation` (degrees); `logo` is a logo id as the Clothing tab lists it (the brand's first logo
// when it is left out or not found), and `method` how it is applied.

import { validBackdrop, BACKDROPS } from './vehicle-layout.js'
import { apparelAsset, APPAREL_METHODS, APPAREL_PRODUCTS, APPAREL_SCHEMA, APPAREL_SIZES, apparelAreas, createApparelLayer, fitApparelLayer } from './apparel-layout.js'

const resolve = (brand, value, seen = new Set()) => {
  if (typeof value !== 'string') return null
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase()
  if (seen.has(value)) return null
  seen.add(value)
  const next = brand.colours?.[value] ?? brand.roles?.[value]
  return next ? resolve(brand, next, seen) : null
}
const finite = (value) => typeof value === 'number' && Number.isFinite(value)

/** The brand's clothing designs, or none. */
export const apparelDesigns = (brand) => (Array.isArray(brand.apparel?.designs) ? brand.apparel.designs : [])

/** What is wrong with a brand's clothing designs, as sentences (none: an empty list). */
export const apparelDesignProblems = (brand) => {
  if (brand.apparel == null) return []
  const designs = brand.apparel.designs
  if (!Array.isArray(designs)) return ['`apparel.designs` must be a list.']
  const problems = []
  const ids = new Set()
  for (const [index, design] of designs.entries()) {
    const name = `Clothing design \`${design?.id ?? index}\``
    const need = (ok, message) => { if (!ok) problems.push(`${name} ${message}`) }
    if (!design || typeof design !== 'object') { problems.push(`Clothing design ${index} must be an object.`); continue }
    need(typeof design.id === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(design.id), 'needs an `id` of lowercase letters, digits and hyphens.')
    need(!ids.has(design.id), 'has the same `id` as another clothing design.')
    ids.add(design.id)
    const product = design.product ?? 'zip-hoodie'
    need(Object.hasOwn(APPAREL_PRODUCTS, product), `names a \`product\` brandkit does not have (${Object.keys(APPAREL_PRODUCTS).join(', ')}).`)
    need(design.colour == null || resolve(brand, design.colour), 'has a `colour` that is not a colour of the brand or #rrggbb.')
    need(design.backdrop == null || validBackdrop(design.backdrop), `has a \`backdrop\` outside ${BACKDROPS.join(', ')} or #rrggbb.`)
    need(design.size == null || Object.hasOwn(APPAREL_SIZES, design.size), `has a \`size\` that is not one of ${Object.keys(APPAREL_SIZES).join(', ')}.`)
    if (!Array.isArray(design.layers)) { need(design.layers == null, 'needs `layers` to be a list.'); continue }
    need(design.layers.length <= 24, 'has more than 24 layers.')
    const areas = Object.hasOwn(APPAREL_PRODUCTS, product) ? apparelAreas(product) : {}
    for (const [at, layer] of design.layers.entries()) {
      const where = `layer ${at + 1}`
      if (!layer || typeof layer !== 'object') { need(false, `has a ${where} that is not an object.`); continue }
      need(Object.hasOwn(areas, layer.area), `puts ${where} on \`${layer.area}\`, which the ${product} does not have (${Object.keys(areas).join(', ')}).`)
      need(layer.method == null || Object.hasOwn(APPAREL_METHODS, layer.method), `has a ${where} \`method\` that is not one of ${Object.keys(APPAREL_METHODS).join(', ')}.`)
      need(finite(layer.width) && layer.width >= 10 && layer.width <= 600, `needs a ${where} \`width\` in millimetres (10 to 600).`)
      for (const key of ['x', 'y']) need(layer[key] == null || (finite(layer[key]) && Math.abs(layer[key]) <= 300), `has a ${where} \`${key}\` that is not a number of millimetres within 300.`)
      need(layer.rotation == null || (finite(layer.rotation) && Math.abs(layer.rotation) <= 180), `has a ${where} \`rotation\` outside −180 to 180.`)
      need(layer.logo == null || typeof layer.logo === 'string', `has a ${where} \`logo\` that is not a logo id.`)
      need(layer.name == null || (typeof layer.name === 'string' && layer.name.length <= 80), `has a ${where} \`name\` that is not text of up to 80 characters.`)
    }
  }
  return problems
}

/**
 * A design as a mockup the Clothing tab opens. `logos` are the tab's logo entries
 * ({ id, make }), `aspectOf(entry)` their width-to-height ratio, and `fallback` the logo used
 * where a layer names none, or one the brand no longer has.
 */
export const apparelDesignProject = (brand, design, { logos = [], aspectOf = () => 3.5, fallback = logos[0] } = {}) => {
  const product = design.product ?? 'zip-hoodie'
  const layers = (design.layers ?? []).map((spec, index) => {
    const logo = logos.find((entry) => entry.id === spec.logo) ?? fallback
    const base = createApparelLayer({ logo: logo?.id ?? '', aspect: logo ? aspectOf(logo) : 3.5, area: spec.area, product, name: spec.name ?? `Layer ${index + 1}` })
    return fitApparelLayer({ ...base, method: spec.method ?? 'print', widthMm: spec.width, xMm: spec.x ?? 0, yMm: spec.y ?? 0, rotation: spec.rotation ?? 0 }, product)
  })
  const first = layers[0]
  return {
    schema: APPAREL_SCHEMA, assetId: apparelAsset(product).id, assetVersion: APPAREL_PRODUCTS[product].version, surfaceVersion: 2,
    product, size: design.size ?? 'M', colour: resolve(brand, design.colour ?? '') ?? '#162a49', backdrop: design.backdrop ?? 'studio',
    layers, selectedLayerId: first?.id ?? null,
    view: first && apparelAreas(product)[first.area]?.surface === 'back' ? 'back' : 'angle', mode: '3d'
  }
}
