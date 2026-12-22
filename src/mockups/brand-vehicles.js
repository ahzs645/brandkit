// A brand's own vehicles (`brand.vehicles.models`): defined in brand.json, carried in its pack and
// offered in the Vehicles tab beside brandkit's. One is either a shape brandkit ships (`base`),
// at the brand's own size and with its own printable areas, or a 3D file in the brand's folder.
//
//   "vehicles": { "models": [
//     { "id": "depot-van", "label": "Depot van", "category": "Van",
//       "base": "sprinter-144", "length": 6.4, "height": 2.8, "colour": "white" },
//     { "id": "tram", "label": "Tram", "category": "Service vehicle",
//       "file": "vehicles/tram.glb", "front": "-x", "length": 18.5,
//       "materials": { "paint": ["Body"], "glass": ["Glass"] },
//       "areas": { "left": { "label": "Left side", "x": 0, "y": 1.2, "width": 6, "height": 0.9 } },
//       "creator": "…", "licence": "CC BY 4.0", "source": "https://…" }
//   ] }
//
// Distances are metres. `x` runs along the vehicle from its centre, negative towards the front;
// `y` is the height above the road.

import { AREA_FRAMES, VEHICLES, frameArea } from './vehicle-layout.js'
import { registerVehicles } from './vehicle-registry.js'

/** Length, width and height of each shape a brand can build on, in metres. Checked against the meshes. */
export const BASE_SIZES = Object.freeze({
  pickup: [5.69, 2.32, 1.96],
  'sprinter-144': [5.944, 2.34, 2.72],
  'model-3': [4.72, 2.09, 1.44],
  shc: [4.7, 2.24, 1.36],
  suv: [4.7, 2.32, 1.69],
  compact: [4.7, 2.27, 1.81],
  'g16-van': [5.18, 2.12, 1.99],
  'g17-pickup': [5.5, 2.31, 1.82],
  'g17-sedan': [5.48, 2.39, 1.45],
  'g17-box': [7.752, 3.0, 3.54],
  'v15-trailer': [7.74, 2.52, 4.11],
  'v15-flatbed': [7.74, 2.51, 1.28],
  'v16-backhoe': [7.81, 2.62, 4.13],
  'v17-compressor': [3.96, 1.78, 1.54],
  'v17-grader': [7.825, 3.4, 2.87],
  'v17-crawler': [4.72, 2.44, 2.8],
  semi: [15.18, 2.84, 4.45],
  tractor: [5.35, 2.84, 3.16],
  trailer: [12.2, 2.5, 4.11],
  'box-truck': [8.56, 2.84, 3.94]
})
export const CATEGORIES = Object.freeze(['Car', 'SUV', 'Pickup', 'Van', 'Service vehicle', 'Freight', 'Equipment', 'Other'])
export const FRONTS = Object.freeze({ '-x': 0, '+x': Math.PI, '+z': -Math.PI / 2, '-z': Math.PI / 2 })
/** How far a shape can be stretched out of its own proportions before its wheels look wrong. */
export const STRETCH = Object.freeze([0.75, 1.35])
export const MAX_VEHICLES = 40

const isRecord = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const hex = (value) => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)
const isColour = (brand, value) => hex(value) || Object.hasOwn(brand.colours ?? {}, value) || Object.hasOwn(brand.roles ?? {}, value)
const metres = (value, low, high) => typeof value === 'number' && Number.isFinite(value) && value >= low && value <= high

/** A path inside the brand's folder with one of `types` as its extension, or null. */
const brandPath = (path, types) => typeof path === 'string' && path.length <= 300 && !/^[/\\]|^[a-z]+:|\\/i.test(path)
  && !path.split('/').some((part) => part === '..' || part === '') && types.includes(path.split('.').pop().toLowerCase()) ? path : null
export const modelFile = (path) => brandPath(path, ['glb'])
export const thumbnailFile = (path) => brandPath(path, ['webp', 'png', 'jpg', 'jpeg'])

export const vehicleModels = (brand) => (Array.isArray(brand?.vehicles?.models) ? brand.vehicles.models : [])

/** Along, up and across: how a vehicle's own size changes its base shape. */
export const stretchOf = ({ base, length, width, height }) => {
  const [l, w, h] = BASE_SIZES[base]
  const x = (length ?? l) / l
  // One size given: the others follow it, so the shape keeps its proportions.
  return { x, y: height ? height / h : x, z: width ? width / w : x }
}

/** What is wrong with a brand's vehicles, as sentences (none: an empty list). */
export const vehicleModelProblems = (brand) => {
  const models = brand?.vehicles?.models
  if (models == null) return []
  if (!Array.isArray(models)) return ['`vehicles.models` must be a list.']
  const problems = []
  const ids = new Set()
  if (models.length > MAX_VEHICLES) problems.push(`A brand can define up to ${MAX_VEHICLES} vehicles.`)
  for (const [index, spec] of models.entries()) {
    if (!isRecord(spec)) { problems.push(`Vehicle ${index} must be an object.`); continue }
    const need = (ok, message) => { if (!ok) problems.push(`Vehicle \`${spec.id ?? index}\` ${message}`) }
    need(typeof spec.id === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(spec.id), 'needs an `id` of lowercase letters, digits and hyphens.')
    need(!Object.hasOwn(VEHICLES, spec.id), 'has the `id` of a vehicle brandkit ships. Choose another.')
    need(!ids.has(spec.id), 'has the same `id` as another vehicle.')
    ids.add(spec.id)
    need(typeof spec.label === 'string' && spec.label.trim() && spec.label.length <= 90, 'needs a `label` of up to 90 characters.')
    for (const key of ['note', 'creator', 'licence', 'title']) need(spec[key] == null || (typeof spec[key] === 'string' && spec[key].length <= 300), `has a \`${key}\` that is not text of up to 300 characters.`)
    for (const key of ['source', 'licenceUrl']) need(spec[key] == null || (typeof spec[key] === 'string' && /^https?:\/\//i.test(spec[key]) && spec[key].length <= 500), `has a \`${key}\` that is not a web address.`)
    need(spec.category == null || CATEGORIES.includes(spec.category), `has a \`category\` outside ${CATEGORIES.join(', ')}.`)
    need(spec.colour == null || isColour(brand, spec.colour), 'has a `colour` that is not a colour of the brand or #rrggbb.')
    need(spec.thumbnail == null || thumbnailFile(spec.thumbnail), 'has a `thumbnail` that is not a WebP, PNG or JPEG inside the brand.')
    need((spec.base == null) !== (spec.file == null), 'needs either a `base` shape or a 3D `file`, not both.')
    if (spec.base != null) {
      const known = Object.hasOwn(BASE_SIZES, spec.base)
      need(known, `names a \`base\` brandkit does not have (${Object.keys(BASE_SIZES).join(', ')}).`)
      for (const key of ['length', 'width', 'height']) need(spec[key] == null || metres(spec[key], 0.5, 40), `needs its \`${key}\` in metres, between 0.5 and 40.`)
      if (known) {
        const { x, y, z } = stretchOf(spec)
        need([y / x, z / x].every((ratio) => ratio >= STRETCH[0] && ratio <= STRETCH[1]), 'is stretched too far from its `base` shape. Keep its proportions closer, or choose another base.')
        need(spec.base !== 'semi' || (spec.width == null && spec.height == null), 'can only set the `length` of a tractor and trailer, so the trailer still turns on its coupling.')
      }
    } else if (spec.file != null) {
      need(modelFile(spec.file), 'needs a `file` that is a .glb inside the brand.')
      need(metres(spec.length, 0.5, 60), 'needs its `length` in metres, between 0.5 and 60.')
      need(spec.front == null || Object.hasOwn(FRONTS, spec.front), `needs its \`front\` as one of ${Object.keys(FRONTS).join(', ')}.`)
      const { paint, glass } = isRecord(spec.materials) ? spec.materials : {}
      const names = (list) => Array.isArray(list) && list.length <= 40 && list.every((name) => typeof name === 'string' && name && name.length <= 200)
      need(names(paint) && paint.length > 0, 'needs `materials.paint`: the names of the materials its paint covers.')
      need(glass == null || names(glass), 'has a `materials.glass` that is not a list of material names.')
      need(isRecord(spec.areas) && Object.keys(spec.areas).length > 0, 'needs `areas`: at least one panel that can carry artwork.')
      // brandkit cannot vouch for a file it does not ship, so its terms travel with it.
      need(typeof spec.licence === 'string' && spec.licence.trim(), 'needs a `licence`: how the brand may use this 3D file.')
    }
    if (spec.areas != null) {
      need(isRecord(spec.areas), 'needs `areas` as an object of panels.')
      for (const [id, area] of Object.entries(isRecord(spec.areas) ? spec.areas : {})) {
        if (!Object.hasOwn(AREA_FRAMES, id)) { need(false, `has an area \`${id}\` outside ${Object.keys(AREA_FRAMES).join(', ')}.`); continue }
        if (area === false && spec.base) continue
        need(isRecord(area) && metres(area.width, 0.05, 40) && metres(area.height, 0.05, 40)
          && ['x', 'y', 'z'].every((key) => area[key] == null || metres(area[key], -40, 40))
          && (area.label == null || (typeof area.label === 'string' && area.label.length <= 60)), `needs numbers in metres for its \`${id}\` area: \`x\`, \`y\`, \`width\` and \`height\`.`)
      }
      if (spec.base && isRecord(spec.areas) && Object.hasOwn(VEHICLES, spec.base)) {
        const left = { ...VEHICLES[spec.base].areas, ...spec.areas }
        need(Object.values(left).some(Boolean), 'has no area left to carry artwork.')
      }
    }
    need(spec.rearFrom == null || metres(spec.rearFrom, -40, 40), 'has a `rearFrom` that is not a distance in metres.')
  }
  return problems
}

const stretchArea = (area, { x, y, z }) => {
  const along = ([a, b, c]) => Math.abs(a) * x + Math.abs(b) * y + Math.abs(c) * z
  return Object.freeze({
    ...area,
    origin: Object.freeze([area.origin[0] * x, area.origin[1] * y, area.origin[2] * z]),
    width: area.width * along(area.uAxis),
    height: area.height * along(area.vAxis)
  })
}

/** Registry entries for a brand's vehicles, by id. Ones that are not valid are left out. */
export const vehicleEntries = (brand) => {
  const out = {}
  for (const spec of vehicleModels(brand)) {
    if (vehicleModelProblems({ ...brand, vehicles: { models: [spec] } }).length || Object.hasOwn(out, spec.id)) continue
    const base = spec.base ? VEHICLES[spec.base] : null
    const stretch = spec.base ? stretchOf(spec) : { x: 1, y: 1, z: 1 }
    const areas = {}
    for (const [id, area] of Object.entries(base?.areas ?? {})) areas[id] = stretchArea(area, stretch)
    for (const [id, area] of Object.entries(spec.areas ?? {})) {
      if (area === false) delete areas[id]
      else areas[id] = frameArea(id, area)
    }
    out[spec.id] = Object.freeze({
      id: spec.id, spec, base: spec.base ?? null, stretch,
      layout: Object.freeze({
        areas: Object.freeze(areas),
        length: base ? base.length * stretch.x : spec.length,
        rearHalf: spec.rearFrom ?? (base ? base.rearHalf * stretch.x : 0)
      })
    })
  }
  return out
}

/** Makes a brand's vehicles the ones the Vehicles tab offers beside brandkit's. */
export const openVehiclesOf = (brand) => registerVehicles(vehicleEntries(brand))

/** The files a brand's vehicles use: their 3D models and thumbnails. */
export const vehicleModelFiles = (brand) => [...new Set(vehicleModels(brand).flatMap((spec) => [modelFile(spec?.file), thumbnailFile(spec?.thumbnail)]).filter(Boolean))]

const slug = (text) => text.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'vehicle'

/**
 * The brand with a vehicle added, or changed when `spec.id` is one it has. `files` holds bytes as
 * base64 by path; they travel in the definition (`brand.assets`) until the pack is rebuilt.
 */
export const withBrandVehicle = (brand, spec, files = {}) => {
  const models = [...vehicleModels(brand)]
  const index = spec.id ? models.findIndex((item) => item.id === spec.id) : -1
  const label = String(spec.label ?? '').trim()
  if (!label) throw new Error('Name this vehicle first.')
  let id = spec.id
  if (index < 0) {
    const start = slug(id ?? label)
    const taken = (name) => Object.hasOwn(VEHICLES, name) || models.some((item) => item.id === name)
    id = start
    for (let n = 2; taken(id); n++) id = `${start}-${n}`
  }
  const clean = Object.fromEntries(Object.entries({ ...spec, id, label }).filter(([, value]) => value != null && value !== ''))
  if (index < 0) models.push(clean)
  else models[index] = clean
  const next = { ...brand, vehicles: { ...brand.vehicles, models } }
  const problems = vehicleModelProblems(next)
  if (problems.length) throw new Error(problems[0])
  const kept = pruned(brand, next)
  return Object.keys(files).length ? { ...kept, assets: { ...kept.assets, ...files } } : kept
}

/** Files only a changed or removed vehicle used do not stay behind in the definition. */
const pruned = (before, next) => {
  const used = new Set(vehicleModelFiles(next))
  const gone = vehicleModelFiles(before).filter((path) => !used.has(path) && next.assets?.[path] != null)
  if (!gone.length) return next
  const assets = Object.fromEntries(Object.entries(next.assets).filter(([path]) => !gone.includes(path)))
  const { assets: _, ...rest } = next
  return Object.keys(assets).length ? { ...rest, assets } : rest
}

/** The brand without a vehicle. A design that still uses it is named rather than broken. */
export const withoutBrandVehicle = (brand, id) => {
  const used = (brand.vehicles?.liveries ?? []).find((livery) => livery.model === id || livery.project?.layers?.some((layer) => layer.model === id))
  if (used) throw new Error(`“${used.label ?? used.id}” uses this vehicle. Remove that design first.`)
  const { models, ...rest } = brand.vehicles ?? {}
  const left = (models ?? []).filter((item) => item.id !== id)
  return pruned(brand, { ...brand, vehicles: { ...rest, ...(left.length && { models: left }) } })
}
