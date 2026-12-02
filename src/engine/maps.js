// Map styling: how a brand's maps look. `brand.maps` describes basemap themes (the colour of
// every kind of land, water, road and label on a vector basemap), the brand's own overlays on it
// (land uses it shades, such as sports pitches or schools), markers, outlined areas, colour
// ramps for data and rules. The **Maps** tab previews each theme as a schematic map, and the kit
// carries the themes as tokens, a MapLibre GL module that recolours an OpenMapTiles style, and a
// preview of each theme.
//
// The basemap is not the brand's: themes recolour a public vector style (OpenMapTiles schema,
// such as OpenFreeMap's Positron) in place. `themeMapStyle()` does that to a style document, and
// `maps/maplibre-theme.js` in the kit does the same in the brand's own site (`MAP_RUNTIME` below;
// test/maps.test.js keeps the two in step).

import { colour, face } from './brand.js'

const esc = (value) => String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const ID = /^[a-z0-9][a-z0-9-]*$/

/**
 * The colour of each kind of basemap feature, in the order the tab lists them. A theme must give
 * `required` slots; any other slot it leaves out takes the colour of its `fallback`.
 */
export const MAP_SLOTS = [
  { key: 'ground', label: 'Ground', use: 'Land background', required: true },
  { key: 'water', label: 'Water', use: 'Seas, lakes and rivers', required: true },
  { key: 'waterway', label: 'Rivers and streams', use: 'Waterway lines', fallback: 'water' },
  { key: 'park', label: 'Parks', use: 'Parks and public green space', fallback: 'ground' },
  { key: 'wood', label: 'Woods', use: 'Woodland and forest cover', fallback: 'park' },
  { key: 'residential', label: 'Residential', use: 'Residential land use', fallback: 'ground' },
  { key: 'building', label: 'Buildings', use: 'Building footprints', fallback: 'residential' },
  { key: 'buildingLine', label: 'Building outlines', use: 'Building footprint edges', fallback: 'building' },
  { key: 'roadMajor', label: 'Major roads', use: 'Motorways, trunk and primary roads', required: true },
  { key: 'roadMinor', label: 'Minor roads', use: 'Streets, paths, tunnels and bridges', fallback: 'roadMajor' },
  { key: 'roadCasing', label: 'Road casings', use: 'The edge drawn under a road', fallback: 'buildingLine' },
  { key: 'rail', label: 'Railways', use: 'Rail lines', fallback: 'roadCasing' },
  { key: 'boundary', label: 'Boundaries', use: 'Country and state lines', fallback: 'label' },
  { key: 'label', label: 'Place labels', use: 'Towns, neighbourhoods, streets', required: true },
  { key: 'labelStrong', label: 'Country and city labels', use: 'The largest place names', fallback: 'label' },
  { key: 'halo', label: 'Label halo', use: 'The outline that keeps labels legible', fallback: 'ground' },
  { key: 'waterLabel', label: 'Water labels', use: 'Seas, lakes and rivers named', fallback: 'label' }
]
const SLOT_KEYS = new Set(MAP_SLOTS.map((slot) => slot.key))
export const MARKER_SHAPES = ['circle', 'cluster', 'pin', 'square', 'pitch']
const CSS_COLOUR = /^(#[0-9a-f]{6}|#[0-9a-f]{8}|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)|transparent)$/i

/** A colour as written in `maps`: a palette key, a role, `#rrggbb`, `#rrggbbaa`, `rgb()`/`rgba()` or `transparent`. */
export const mapColour = (brand, value) => (value == null ? undefined : colour(brand, value))
const valid = (brand, value) => CSS_COLOUR.test(String(mapColour(brand, value) ?? ''))

export const hasMaps = (brand) => Boolean(brand?.maps?.themes?.length)

const brandIcon = (brand, id) => brand?.icons?.items?.find((item) => item.id === id)

/**
 * One of the brand's icons (brand.icons) drawn for a map: a group of `size` at (x, y), its
 * `currentColor` strokes and fills set in `colour`. Empty when the brand has no such icon.
 */
export const mapIconMarkup = (brand, id, { x = 0, y = 0, size = 24, colour = 'currentColor' } = {}) => {
  const item = brandIcon(brand, id)
  if (!item) return ''
  const box = item.size ?? brand.icons.size ?? 24
  const paint = (value) => (String(value) === 'currentColor' ? colour : value)
  const attributes = Object.entries(brand.icons.attrs ?? {}).map(([key, value]) => ` ${key}="${esc(paint(value))}"`).join('')
  return `<g transform="translate(${x} ${y}) scale(${size / box})"${attributes}>${item.content.replace(/currentColor/g, colour)}</g>`
}

/** The map icons (maps.icons), each with its colour resolved and its id (the icon's, unless it names its own). */
export const mapIcons = (brand) => (brand?.maps?.icons ?? []).map((entry) => ({ ...entry, id: entry.id ?? entry.icon, colour: mapColour(brand, entry.colour ?? 'ink') }))

/** A map icon on its own, as an SVG document: the brand icon in the icon's colour. */
export const mapIconSvg = (brand, id, { size = 48 } = {}) => {
  const entry = mapIcons(brand).find((item) => item.id === id)
  if (!entry) throw new Error(`${brand.name} has no map icon \`${id}\`.`)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}"><title>${esc(`${brand.name} / ${entry.label ?? entry.id} map icon`)}</title>${mapIconMarkup(brand, entry.icon, { colour: entry.colour })}</svg>\n`
}

/** The id of the theme a map opens in. */
export const defaultMapTheme = (brand) => {
  const themes = brand?.maps?.themes ?? []
  return (themes.find((theme) => theme.id === brand.maps.default) ?? themes[0])?.id
}

const opacityOf = (value, otherwise) => (typeof value === 'number' ? value : otherwise)
const overrideOf = (value) => (value == null ? {} : typeof value === 'string' ? { colour: value } : value)

/**
 * Every theme with its colours resolved to CSS colours: `{ id, label, use, dark, colours,
 * overlays: { id: { colour, outline, opacity } }, ramps: { id: [stops] }, areas: { id: { stroke, fill } } }`.
 */
export const mapThemes = (brand) => {
  const maps = brand?.maps
  if (!maps?.themes?.length) return []
  const resolve = (value) => mapColour(brand, value)
  return maps.themes.map((theme) => {
    const colours = {}
    const slot = (key, seen = new Set()) => {
      if (colours[key]) return colours[key]
      const given = theme.colours?.[key]
      if (given != null) return (colours[key] = resolve(given))
      const fallback = MAP_SLOTS.find((entry) => entry.key === key)?.fallback
      if (!fallback || seen.has(fallback)) return undefined
      seen.add(key)
      return (colours[key] = slot(fallback, seen))
    }
    for (const { key } of MAP_SLOTS) slot(key)
    const overlays = {}
    for (const overlay of maps.overlays ?? []) {
      const own = overrideOf(theme.overlays?.[overlay.id])
      overlays[overlay.id] = {
        colour: resolve(own.colour ?? overlay.colour),
        outline: own.outline === false || overlay.outline == null && own.outline == null ? null : resolve(own.outline ?? overlay.outline),
        opacity: opacityOf(own.opacity, opacityOf(overlay.opacity, 1))
      }
    }
    const ramps = {}
    for (const ramp of maps.ramps ?? []) ramps[ramp.id] = (theme.ramps?.[ramp.id] ?? ramp.stops ?? []).map(resolve)
    const areas = {}
    for (const area of maps.areas ?? []) {
      const own = theme.areas?.[area.id]
      const given = typeof own === 'string' ? { stroke: own } : own ?? {}
      areas[area.id] = { stroke: resolve(given.stroke ?? area.stroke), fill: resolve(given.fill ?? area.fill ?? null) }
    }
    return { id: theme.id, label: theme.label ?? theme.id, use: theme.use ?? '', dark: Boolean(theme.dark), colours, overlays, ramps, areas }
  })
}

export const mapTheme = (brand, id = defaultMapTheme(brand)) => mapThemes(brand).find((theme) => theme.id === id)

/** What is wrong with `brand.maps`, as messages for validateBrand(). */
export const mapProblems = (brand) => {
  const maps = brand?.maps
  if (maps == null) return []
  const problems = []
  const need = (ok, message) => { if (!ok) problems.push(message) }
  if (typeof maps !== 'object' || Array.isArray(maps)) return ['`maps` must be an object.']
  need(Array.isArray(maps.themes) && maps.themes.length > 0, '`maps.themes` needs at least one theme.')
  const unique = (list, what) => {
    const seen = new Set()
    for (const item of list ?? []) {
      need(typeof item?.id === 'string' && ID.test(item.id), `${what} \`${item?.id ?? '?'}\` needs an id of lower-case letters, digits and hyphens.`)
      need(!seen.has(item?.id), `${what} \`${item?.id}\` is listed twice.`)
      seen.add(item?.id)
    }
    return seen
  }
  const colourOk = (value, where) => need(valid(brand, value), `${where} is \`${value}\`, which is not a colour of the brand or a CSS colour (#rrggbb, rgba(), transparent).`)
  for (const key of ['themes', 'overlays', 'markers', 'areas', 'ramps', 'rules']) need(maps[key] == null || Array.isArray(maps[key]), `\`maps.${key}\` must be a list.`)
  if (problems.length) return problems
  const themes = unique(maps.themes, 'Map theme')
  const overlays = unique(maps.overlays, 'Map overlay')
  const ramps = unique(maps.ramps, 'Map ramp')
  const areas = unique(maps.areas, 'Map area')
  unique(maps.markers, 'Map marker')
  need(maps.default == null || themes.has(maps.default), `\`maps.default\` names theme \`${maps.default}\`, which is not defined.`)
  if (maps.basemap != null) {
    need(typeof maps.basemap.style === 'string' && /^https:\/\//.test(maps.basemap.style), '`maps.basemap.style` must be an https address of a MapLibre style.')
    need(maps.basemap.schema == null || maps.basemap.schema === 'openmaptiles', '`maps.basemap.schema` can only be `openmaptiles`.')
  }
  for (const [role, key] of Object.entries(maps.fonts ?? {})) need(Boolean(brand.fonts?.[key]), `\`maps.fonts.${role}\` names font \`${key}\`, which is not one of the brand's fonts.`)
  for (const theme of maps.themes) {
    const where = `Map theme \`${theme.id}\``
    need(theme.colours && typeof theme.colours === 'object', `${where} needs its \`colours\`.`)
    for (const slot of MAP_SLOTS.filter((entry) => entry.required)) need(theme.colours?.[slot.key] != null, `${where} needs a \`${slot.key}\` colour.`)
    for (const [key, value] of Object.entries(theme.colours ?? {})) {
      need(SLOT_KEYS.has(key), `${where} has a colour for \`${key}\`, which is not a basemap feature (${[...SLOT_KEYS].join(', ')}).`)
      colourOk(value, `${where}'s \`${key}\``)
    }
    for (const [id, value] of Object.entries(theme.overlays ?? {})) {
      need(overlays.has(id), `${where} sets overlay \`${id}\`, which is not in \`maps.overlays\`.`)
      const own = overrideOf(value)
      if (own.colour != null) colourOk(own.colour, `${where}'s overlay \`${id}\``)
      if (own.outline != null && own.outline !== false) colourOk(own.outline, `${where}'s overlay \`${id}\` outline`)
    }
    for (const [id, stops] of Object.entries(theme.ramps ?? {})) {
      need(ramps.has(id), `${where} sets ramp \`${id}\`, which is not in \`maps.ramps\`.`)
      need(Array.isArray(stops) && stops.length >= 2, `${where}'s ramp \`${id}\` needs two or more colours.`)
      for (const stop of Array.isArray(stops) ? stops : []) colourOk(stop, `${where}'s ramp \`${id}\``)
    }
    for (const [id, value] of Object.entries(theme.areas ?? {})) {
      need(areas.has(id), `${where} sets area \`${id}\`, which is not in \`maps.areas\`.`)
      const given = typeof value === 'string' ? { stroke: value } : value ?? {}
      for (const key of ['stroke', 'fill']) if (given[key] != null) colourOk(given[key], `${where}'s area \`${id}\` ${key}`)
    }
  }
  for (const overlay of maps.overlays ?? []) {
    const where = `Map overlay \`${overlay.id}\``
    colourOk(overlay.colour, `${where}'s colour`)
    if (overlay.outline != null) colourOk(overlay.outline, `${where}'s outline`)
    need(Array.isArray(overlay.classes) && overlay.classes.length > 0 && overlay.classes.every((value) => typeof value === 'string'), `${where} needs the \`classes\` of land use it shades.`)
    need(overlay.opacity == null || typeof overlay.opacity === 'number' && overlay.opacity >= 0 && overlay.opacity <= 1, `${where}'s opacity must be between 0 and 1.`)
  }
  for (const marker of maps.markers ?? []) {
    const where = `Map marker \`${marker.id}\``
    need(typeof marker.label === 'string' && marker.label, `${where} needs a label.`)
    need(marker.shape == null || MARKER_SHAPES.includes(marker.shape), `${where}'s shape must be one of ${MARKER_SHAPES.join(', ')}.`)
    colourOk(marker.fill, `${where}'s fill`)
    for (const key of ['stroke', 'text', 'flag']) if (marker[key] != null) colourOk(marker[key], `${where}'s ${key}`)
  }
  for (const area of maps.areas ?? []) {
    const where = `Map area \`${area.id}\``
    colourOk(area.stroke, `${where}'s stroke`)
    if (area.fill != null) colourOk(area.fill, `${where}'s fill`)
    need(area.dash == null || Array.isArray(area.dash) && area.dash.every((value) => typeof value === 'number' && value >= 0), `${where}'s dash must be a list of numbers.`)
  }
  for (const ramp of maps.ramps ?? []) {
    need(Array.isArray(ramp.stops) && ramp.stops.length >= 2, `Map ramp \`${ramp.id}\` needs two or more colours in \`stops\`.`)
    for (const stop of ramp.stops ?? []) colourOk(stop, `Map ramp \`${ramp.id}\``)
  }
  const iconOk = (id, where) => need(Boolean(brandIcon(brand, id)), `${where} names icon \`${id}\`, which is not one of the brand's icons (\`icons.items\`).`)
  need(maps.icons == null || Array.isArray(maps.icons), '`maps.icons` must be a list.')
  const iconIds = new Set()
  for (const entry of Array.isArray(maps.icons) ? maps.icons : []) {
    const id = entry?.id ?? entry?.icon
    const where = `Map icon \`${id ?? '?'}\``
    need(typeof entry?.icon === 'string', `${where} needs the \`icon\` it draws.`)
    if (typeof entry?.icon === 'string') iconOk(entry.icon, where)
    need(typeof id === 'string' && ID.test(id), `${where} needs an id of lower-case letters, digits and hyphens.`)
    need(!iconIds.has(id), `${where} is listed twice.`)
    iconIds.add(id)
    if (entry?.colour != null) colourOk(entry.colour, `${where}'s colour`)
  }
  for (const marker of maps.markers ?? []) if (marker.icon != null) iconOk(marker.icon, `Map marker \`${marker.id}\``)
  for (const overlay of maps.overlays ?? []) if (overlay.icon != null) iconOk(overlay.icon, `Map overlay \`${overlay.id}\``)
  // The live preview's camera and sample places (the Maps tab's live map).
  const lngLat = (value) => Array.isArray(value) && value.length === 2 && value.every((n) => typeof n === 'number' && Number.isFinite(n)) && Math.abs(value[0]) <= 180 && Math.abs(value[1]) <= 90
  if (maps.preview?.center != null) need(lngLat(maps.preview.center), '`maps.preview.center` must be [longitude, latitude].')
  if (maps.preview?.zoom != null) need(typeof maps.preview.zoom === 'number' && maps.preview.zoom >= 0 && maps.preview.zoom <= 22, '`maps.preview.zoom` must be a number from 0 to 22.')
  const markerIds = new Set((maps.markers ?? []).map((marker) => marker.id))
  for (const place of maps.preview?.places ?? []) {
    const where = `Preview place \`${place?.label ?? '?'}\``
    need(lngLat(place?.at), `${where} needs \`at\`: [longitude, latitude].`)
    need((place?.marker == null) !== (place?.icon == null), `${where} needs a \`marker\` or an \`icon\`, not both.`)
    need(place?.text == null || typeof place.text === 'string' && place.text.length <= 4, `${where}'s \`text\` must be up to four characters.`)
    if (place?.marker != null) need(markerIds.has(place.marker), `${where} names marker \`${place.marker}\`, which is not in \`maps.markers\`.`)
    if (place?.icon != null) need(iconIds.has(place.icon), `${where} names map icon \`${place.icon}\`, which is not in \`maps.icons\`.`)
  }
  for (const rule of maps.rules ?? []) need(typeof rule?.title === 'string' && typeof rule?.text === 'string', 'Each map rule needs a title and text.')
  return problems
}

// ---------------------------------------------------------------------------------------------
// MapLibre: recolouring an OpenMapTiles style. MAP_RUNTIME is the same code as the kit's module.

const sourceLayer = (layer) => layer['source-layer'] ?? ''

/** The paint a theme gives one layer of an OpenMapTiles style, or null to leave it as it is. */
export const mapLayerPaint = (layer, c) => {
  const id = layer.id
  const from = sourceLayer(layer)
  const type = layer.type
  if (type === 'background') return { 'background-color': c.ground }
  if (type === 'symbol') {
    if (from === 'water_name' || /water/.test(id)) return { 'text-color': c.waterLabel, 'text-halo-color': c.water }
    if (/country|city|capital|continent/.test(id)) return { 'text-color': c.labelStrong, 'text-halo-color': c.halo }
    return { 'text-color': c.label, 'text-halo-color': c.halo }
  }
  if (from === 'water' || id === 'water') return type === 'fill' ? { 'fill-color': c.water } : null
  if (from === 'waterway' || id === 'waterway') return type === 'line' ? { 'line-color': c.waterway } : null
  if (from === 'park' || id === 'park') return type === 'fill' ? { 'fill-color': c.park } : null
  if (from === 'landcover' || id.startsWith('landcover')) return type === 'fill' ? { 'fill-color': /wood|forest/.test(id) ? c.wood : /grass|park/.test(id) ? c.park : c.ground } : null
  if (from === 'landuse' || id.startsWith('landuse')) return type === 'fill' && /residential|suburb|neighbourhood/.test(id) ? { 'fill-color': c.residential } : null
  if (from === 'building' || id.startsWith('building')) return type === 'fill' ? { 'fill-color': c.building, 'fill-outline-color': c.buildingLine } : null
  if (from === 'aeroway' || id.startsWith('aeroway')) return type === 'fill' ? { 'fill-color': c.residential } : type === 'line' ? { 'line-color': c.roadMinor } : null
  if (from === 'boundary' || id.startsWith('boundary')) return type === 'line' ? { 'line-color': c.boundary } : null
  if (from === 'transportation' || /highway|road|tunnel|bridge|railway|motorway/.test(id)) {
    if (type === 'fill') return { 'fill-color': c.ground }
    if (type !== 'line') return null
    if (/rail/.test(id)) return { 'line-color': c.rail }
    if (/casing/.test(id)) return { 'line-color': c.roadCasing }
    if (/motorway|major|trunk|primary/.test(id)) return { 'line-color': c.roadMajor }
    return { 'line-color': c.roadMinor }
  }
  return null
}

/** The MapLibre layers that draw a theme's overlays: a fill each, and a line where it has an outline. */
export const mapOverlayLayers = (overlays, theme, { source = 'openmaptiles', prefix = 'brand-' } = {}) => {
  const layers = []
  for (const overlay of overlays) {
    const own = theme.overlays[overlay.id]
    const filter = ['in', ['get', 'class'], ['literal', overlay.classes]]
    const base = { source, 'source-layer': overlay.sourceLayer ?? 'landuse', minzoom: overlay.minzoom ?? 11 }
    layers.push({ id: `${prefix}${overlay.id}`, type: 'fill', ...base, filter, paint: { 'fill-color': own.colour, 'fill-opacity': own.opacity } })
    if (own.outline) layers.push({ id: `${prefix}${overlay.id}-line`, type: 'line', ...base, minzoom: overlay.outlineMinzoom ?? Math.max(base.minzoom, 13), filter, paint: { 'line-color': own.outline, 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 0.5, 18, 2.5] } })
  }
  return layers
}

// Overlays sit above land cover and land use, and below waterways, buildings, roads and labels.
const aboveOverlays = (layer) => layer.type === 'symbol' || ['waterway', 'building', 'transportation', 'aeroway', 'boundary'].includes(sourceLayer(layer))

/**
 * A MapLibre style document recoloured in one of the brand's themes, with its overlays added.
 * `style` is an OpenMapTiles style (such as `maps.basemap.style`, fetched); it is not changed.
 */
export const themeMapStyle = (style, brand, id = defaultMapTheme(brand), options = {}) => {
  const theme = mapTheme(brand, id)
  if (!theme) throw new Error(`${brand.name} has no map theme \`${id}\`.`)
  const out = structuredClone(style)
  const source = options.source ?? Object.keys(out.sources ?? {}).find((key) => out.sources[key].type === 'vector') ?? 'openmaptiles'
  const layers = []
  for (const layer of out.layers ?? []) {
    const paint = mapLayerPaint(layer, theme.colours)
    layers.push(paint ? { ...layer, paint: { ...layer.paint, ...paint } } : layer)
  }
  const at = layers.findIndex(aboveOverlays)
  layers.splice(at < 0 ? layers.length : at, 0, ...mapOverlayLayers(brand.maps.overlays ?? [], theme, { source, prefix: options.prefix }))
  out.layers = layers
  out.name = `${style.name ?? 'Basemap'} · ${brand.name} ${theme.label}`
  out.metadata = { ...out.metadata, 'brandkit:brand': brand.id, 'brandkit:theme': theme.id }
  return out
}

/** The themes as data for a site: resolved colours, overlays, markers, areas and ramps. */
export const mapTokens = ({ brand }) => {
  const maps = brand.maps
  const labelFace = maps.fonts?.labels ? face(brand, maps.fonts.labels) : null
  const interfaceFace = maps.fonts?.interface ? face(brand, maps.fonts.interface) : null
  return {
    schema: 'brandkit/map-themes/1',
    brand: brand.name,
    brandId: brand.id,
    version: brand.version ?? null,
    status: maps.status ?? null,
    basemap: maps.basemap ?? null,
    default: defaultMapTheme(brand),
    fonts: { labels: labelFace?.stack ?? null, interface: interfaceFace?.stack ?? null },
    slots: MAP_SLOTS.map(({ key, label, use }) => ({ key, label, use })),
    themes: mapThemes(brand),
    overlays: (maps.overlays ?? []).map((overlay) => ({ ...overlay, colour: mapColour(brand, overlay.colour), outline: mapColour(brand, overlay.outline) ?? null })),
    markers: (maps.markers ?? []).map((marker) => ({ ...marker, fill: mapColour(brand, marker.fill), stroke: mapColour(brand, marker.stroke) ?? null, text: mapColour(brand, marker.text) ?? null, flag: mapColour(brand, marker.flag) ?? null })),
    areas: (maps.areas ?? []).map((area) => ({ ...area, stroke: mapColour(brand, area.stroke), fill: mapColour(brand, area.fill) ?? null })),
    ramps: (maps.ramps ?? []).map((ramp) => ({ ...ramp, stops: ramp.stops.map((stop) => mapColour(brand, stop)) })),
    icons: mapIcons(brand),
    rules: maps.rules ?? [],
    // SVG documents for MapLibre symbol layers: `brand-icon-<id>` and `brand-marker-<id>`.
    images: mapImages(brand)
  }
}

/** Every map icon and marker as an SVG document, by the image id a symbol layer names. */
export const mapImages = (brand) => Object.fromEntries([
  ...mapIcons(brand).map((entry) => [`brand-icon-${entry.id}`, mapIconSvg(brand, entry.id)]),
  ...(brand.maps?.markers ?? []).map((marker) => [`brand-marker-${marker.id}`, mapMarkerSvg(brand, marker.id)])
])

// The kit's module: the same recolouring for a site's own MapLibre map, with no dependencies.
// test/maps.test.js runs it against themeMapStyle() on the same style.
const MAP_RUNTIME = `
const sourceLayer = (layer) => layer['source-layer'] ?? ''

/** The paint a theme gives one layer of an OpenMapTiles style, or null to leave it as it is. */
export const layerPaint = (layer, c) => {
  const id = layer.id
  const from = sourceLayer(layer)
  const type = layer.type
  if (type === 'background') return { 'background-color': c.ground }
  if (type === 'symbol') {
    if (from === 'water_name' || /water/.test(id)) return { 'text-color': c.waterLabel, 'text-halo-color': c.water }
    if (/country|city|capital|continent/.test(id)) return { 'text-color': c.labelStrong, 'text-halo-color': c.halo }
    return { 'text-color': c.label, 'text-halo-color': c.halo }
  }
  if (from === 'water' || id === 'water') return type === 'fill' ? { 'fill-color': c.water } : null
  if (from === 'waterway' || id === 'waterway') return type === 'line' ? { 'line-color': c.waterway } : null
  if (from === 'park' || id === 'park') return type === 'fill' ? { 'fill-color': c.park } : null
  if (from === 'landcover' || id.startsWith('landcover')) return type === 'fill' ? { 'fill-color': /wood|forest/.test(id) ? c.wood : /grass|park/.test(id) ? c.park : c.ground } : null
  if (from === 'landuse' || id.startsWith('landuse')) return type === 'fill' && /residential|suburb|neighbourhood/.test(id) ? { 'fill-color': c.residential } : null
  if (from === 'building' || id.startsWith('building')) return type === 'fill' ? { 'fill-color': c.building, 'fill-outline-color': c.buildingLine } : null
  if (from === 'aeroway' || id.startsWith('aeroway')) return type === 'fill' ? { 'fill-color': c.residential } : type === 'line' ? { 'line-color': c.roadMinor } : null
  if (from === 'boundary' || id.startsWith('boundary')) return type === 'line' ? { 'line-color': c.boundary } : null
  if (from === 'transportation' || /highway|road|tunnel|bridge|railway|motorway/.test(id)) {
    if (type === 'fill') return { 'fill-color': c.ground }
    if (type !== 'line') return null
    if (/rail/.test(id)) return { 'line-color': c.rail }
    if (/casing/.test(id)) return { 'line-color': c.roadCasing }
    if (/motorway|major|trunk|primary/.test(id)) return { 'line-color': c.roadMajor }
    return { 'line-color': c.roadMinor }
  }
  return null
}

/** The layers that draw a theme's overlays: a fill each, and a line where it has an outline. */
export const overlayLayers = (theme, { source = 'openmaptiles', prefix = 'brand-' } = {}) => {
  const layers = []
  for (const overlay of overlays) {
    const own = theme.overlays[overlay.id]
    const filter = ['in', ['get', 'class'], ['literal', overlay.classes]]
    const base = { source, 'source-layer': overlay.sourceLayer ?? 'landuse', minzoom: overlay.minzoom ?? 11 }
    layers.push({ id: prefix + overlay.id, type: 'fill', ...base, filter, paint: { 'fill-color': own.colour, 'fill-opacity': own.opacity } })
    if (own.outline) layers.push({ id: prefix + overlay.id + '-line', type: 'line', ...base, minzoom: overlay.outlineMinzoom ?? Math.max(base.minzoom, 13), filter, paint: { 'line-color': own.outline, 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 0.5, 18, 2.5] } })
  }
  return layers
}

const aboveOverlays = (layer) => layer.type === 'symbol' || ['waterway', 'building', 'transportation', 'aeroway', 'boundary'].includes(sourceLayer(layer))
const themeOf = (id) => {
  const theme = themes.find((entry) => entry.id === (id ?? defaultTheme))
  if (!theme) throw new Error('No map theme ' + id + ': ' + themes.map((entry) => entry.id).join(', '))
  return theme
}

/**
 * An OpenMapTiles style recoloured in a theme, with the brand's overlays added. Fetch the
 * basemap's style (basemap.style) and pass it here, then give the result to new maplibregl.Map().
 */
export const themeStyle = (style, id = defaultTheme, options = {}) => {
  const theme = themeOf(id)
  const out = structuredClone(style)
  const source = options.source ?? Object.keys(out.sources ?? {}).find((key) => out.sources[key].type === 'vector') ?? 'openmaptiles'
  const layers = []
  for (const layer of out.layers ?? []) {
    const paint = layerPaint(layer, theme.colours)
    layers.push(paint ? { ...layer, paint: { ...layer.paint, ...paint } } : layer)
  }
  const at = layers.findIndex(aboveOverlays)
  layers.splice(at < 0 ? layers.length : at, 0, ...overlayLayers(theme, { source, prefix: options.prefix }))
  out.layers = layers
  out.name = (style.name ?? 'Basemap') + ' · ' + brand + ' ' + theme.label
  out.metadata = { ...out.metadata, 'brandkit:brand': brandId, 'brandkit:theme': theme.id }
  return out
}

/** Recolour a loaded map in place (a theme switch without reloading tiles). */
export const applyTheme = (map, id = defaultTheme, { prefix = 'brand-' } = {}) => {
  const theme = themeOf(id)
  for (const layer of map.getStyle().layers) {
    const paint = layerPaint(layer, theme.colours)
    if (paint) for (const [key, value] of Object.entries(paint)) map.setPaintProperty(layer.id, key, value)
  }
  for (const overlay of overlays) {
    const own = theme.overlays[overlay.id]
    if (map.getLayer(prefix + overlay.id)) {
      map.setPaintProperty(prefix + overlay.id, 'fill-color', own.colour)
      map.setPaintProperty(prefix + overlay.id, 'fill-opacity', own.opacity)
    }
    if (own.outline && map.getLayer(prefix + overlay.id + '-line')) map.setPaintProperty(prefix + overlay.id + '-line', 'line-color', own.outline)
  }
}

/**
 * Adds the brand's map icons and markers to a map as images (\`brand-icon-<id>\`,
 * \`brand-marker-<id>\`) for symbol layers' icon-image. Call it after the style loads, and again
 * after a style change. Needs a browser (it draws each SVG onto a canvas).
 */
export const addIcons = async (map, { pixelRatio = 2 } = {}) => {
  await Promise.all(Object.entries(images).map(async ([id, svg]) => {
    if (map.hasImage(id)) return
    const image = new Image()
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(image.width * pixelRatio)
    canvas.height = Math.round(image.height * pixelRatio)
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    if (!map.hasImage(id)) map.addImage(id, context.getImageData(0, 0, canvas.width, canvas.height), { pixelRatio })
  }))
}

/** A MapLibre interpolate expression over a ramp: ramp('countries', ['get', 'count'], 1, 36). */
export const ramp = (id, input, min = 0, max = 1, themeId = defaultTheme) => {
  const stops = themeOf(themeId).ramps[id]
  if (!stops) throw new Error('No map ramp ' + id)
  return ['interpolate', ['linear'], input, ...stops.flatMap((stop, index) => [min + (max - min) * index / (stops.length - 1), stop])]
}
`

/** `maps/maplibre-theme.js`: the themes and the code that applies them, as one ES module. */
export const mapThemeModule = (ctx) => {
  const data = mapTokens(ctx)
  const value = (name, of) => `export const ${name} = ${JSON.stringify(of, null, 2)}\n`
  return `// ${data.brand} map themes for MapLibre GL, made by brandkit from brand.json (maps).
// Every theme recolours an OpenMapTiles vector style such as ${data.basemap?.name ?? 'OpenFreeMap Positron'}:
//
//   import { basemap, themeStyle, applyTheme } from './maplibre-theme.js'
//   const style = themeStyle(await (await fetch(basemap.style)).json(), '${data.default}')
//   const map = new maplibregl.Map({ container: 'map', style })
//   map.on('style.load', () => addIcons(map)) // brand-icon-* and brand-marker-* for symbol layers
//   // later: applyTheme(map, '${data.themes.at(-1)?.id ?? data.default}')
//
// Regenerate this file from the brand rather than editing it.

export const brand = ${JSON.stringify(data.brand)}
export const brandId = ${JSON.stringify(data.brandId)}
export const defaultTheme = ${JSON.stringify(data.default)}
${value('basemap', data.basemap ?? { name: 'OpenFreeMap Positron', style: 'https://tiles.openfreemap.org/styles/positron', schema: 'openmaptiles' })}${value('fonts', data.fonts)}${value('themes', data.themes)}${value('overlays', data.overlays)}${value('markers', data.markers)}${value('areas', data.areas)}${value('ramps', data.ramps)}${value('icons', data.icons)}${value('images', data.images)}${MAP_RUNTIME}`
}

/** `maps/README.md`: what the map files are and how to use them. */
export const mapReadme = ({ brand }) => {
  const maps = brand.maps
  const themes = mapThemes(brand)
  const lines = [
    `# ${brand.name} maps`,
    '',
    maps.status ? `> ${maps.status}\n` : null,
    maps.note ?? null,
    maps.note ? '' : null,
    `Basemap: ${maps.basemap?.name ?? 'any OpenMapTiles vector style'}${maps.basemap?.style ? ` (\`${maps.basemap.style}\`)` : ''}. The themes recolour it; the basemap itself is not the brand's${maps.basemap?.attribution ? `, and its attribution (${maps.basemap.attribution}) stays on every map` : ''}.`,
    '',
    '- `maplibre-theme.js`: the themes and `themeStyle()` / `applyTheme()` / `ramp()` for MapLibre GL, with no dependencies.',
    '- `map-themes.json`: the same data, every colour resolved.',
    '- `preview-<theme>.svg`: a schematic preview of each theme (not real geography).',
    maps.icons?.length ? '- `icons/<id>.svg`: each map icon in its colour; `markers/<id>.svg`: each marker. `addIcons(map)` adds both to a MapLibre map as `brand-icon-<id>` and `brand-marker-<id>`.' : '- `markers/<id>.svg`: each marker. `addIcons(map)` adds them to a MapLibre map as `brand-marker-<id>`.',
    '',
    '## Themes',
    '',
    `| Theme | Ground | Water | Major roads | Labels | Use |`,
    '| --- | --- | --- | --- | --- | --- |',
    ...themes.map((theme) => `| ${theme.label}${theme.id === defaultMapTheme(brand) ? ' (default)' : ''} | \`${theme.colours.ground}\` | \`${theme.colours.water}\` | \`${theme.colours.roadMajor}\` | \`${theme.colours.labelStrong}\` | ${theme.use} |`),
    ''
  ]
  if (maps.overlays?.length) lines.push('## Overlays', '', '| Overlay | Colour | Opacity | Land use |', '| --- | --- | ---: | --- |', ...maps.overlays.map((overlay) => `| ${overlay.label ?? overlay.id} | \`${mapColour(brand, overlay.colour)}\` | ${Math.round((overlay.opacity ?? 1) * 100)}% | ${overlay.classes.join(', ')} |`), '')
  if (maps.markers?.length) lines.push('## Markers', '', '| Marker | Fill | Meaning |', '| --- | --- | --- |', ...maps.markers.map((marker) => `| ${marker.label} | \`${mapColour(brand, marker.fill)}\` | ${marker.meaning ?? ''} |`), '')
  if (maps.icons?.length) lines.push('## Icons', '', '| Icon | Colour | Use |', '| --- | --- | --- |', ...mapIcons(brand).map((entry) => `| ${entry.label ?? entry.id} | \`${entry.colour}\` | ${entry.use ?? ''} |`), '')
  if (maps.areas?.length) lines.push('## Areas', '', '| Area | Stroke | Use |', '| --- | --- | --- |', ...maps.areas.map((area) => `| ${area.label ?? area.id} | \`${mapColour(brand, area.stroke)}\` | ${area.use ?? ''} |`), '')
  if (maps.ramps?.length) lines.push('## Ramps', '', ...maps.ramps.map((ramp) => `- **${ramp.label ?? ramp.id}:** ${ramp.stops.map((stop) => `\`${mapColour(brand, stop)}\``).join(' → ')}${ramp.use ? `. ${ramp.use}` : ''}`), '')
  if (maps.rules?.length) lines.push('## Rules', '', ...maps.rules.map((rule) => `- **${rule.title}:** ${rule.text}`), '')
  return `${lines.filter((line) => line !== null).join('\n').trim()}\n`
}

// ---------------------------------------------------------------------------------------------
// The schematic preview: a made-up town drawn in a theme's colours, with the brand's overlays,
// areas, markers and first ramp. Not real geography, and drawn the same every time.

const WIDTH = 960
const HEIGHT = 600

// `label` is the number or count a marker shows: the preview's sample, a place's own, or none.
const markerSvg = (brand, marker, x, y, label = '') => {
  const fill = mapColour(brand, marker.fill)
  const stroke = mapColour(brand, marker.stroke) ?? '#FFFFFF'
  const text = mapColour(brand, marker.text) ?? '#FFFFFF'
  const flag = mapColour(brand, marker.flag)
  const shape = marker.shape ?? 'circle'
  const icon = (cx, cy, size) => mapIconMarkup(brand, marker.icon, { x: cx - size / 2, y: cy - size / 2, size, colour: text })
  if (shape === 'cluster') return `<g><circle cx="${x}" cy="${y}" r="17" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" font-weight="700" fill="${text}">${esc(label)}</text></g>`
  if (shape === 'pin') return `<g><path d="M${x} ${y + 16}c-7-9-13-14-13-22a13 13 0 0 1 26 0c0 8-6 13-13 22z" fill="${fill}" stroke="${stroke}" stroke-width="2"/>${marker.icon ? icon(x, y - 6, 15) : `<circle cx="${x}" cy="${y - 6}" r="4" fill="${stroke}"/>`}</g>`
  if (shape === 'square') return `<g><rect x="${x - 12}" y="${y - 12}" width="24" height="24" rx="4" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>${marker.icon ? icon(x, y, 15) : ''}</g>`
  if (shape === 'pitch') {
    return `<g transform="translate(${x - 15} ${y - 10})"><rect width="30" height="20" rx="2" fill="${fill}" stroke="${stroke}" stroke-width="2"/><line x1="15" y1="2" x2="15" y2="18" stroke="${stroke}" stroke-width="1.2"/><circle cx="15" cy="10" r="3.5" fill="none" stroke="${stroke}" stroke-width="1.2"/>${flag ? `<line x1="29" y1="1" x2="29" y2="-12" stroke="${stroke}" stroke-width="1.5"/><path d="M29 -12h9l-3 3.5 3 3.5h-9z" fill="${flag}"/>` : ''}</g>`
  }
  if (marker.icon) return `<g><circle cx="${x}" cy="${y}" r="13" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/>${icon(x, y, 15)}</g>`
  return `<g><circle cx="${x}" cy="${y}" r="10" fill="${fill}" stroke="${stroke}" stroke-width="2.5"/><text x="${x}" y="${y + 3.5}" text-anchor="middle" font-size="10" font-weight="700" fill="${text}">${esc(label)}</text></g>`
}

// Map icons sit on a white disc in every theme: their colours are chosen to read on white, and a
// disc in a dark theme's halo colour would hide a dark icon.
const POI_DISC = '#FFFFFF'

/** A map icon as a place of interest: the icon in its colour on a white disc edged in it. */
export const mapPoiSvg = (brand, id) => {
  const entry = mapIcons(brand).find((item) => item.id === id)
  if (!entry) throw new Error(`${brand.name} has no map icon \`${id}\`.`)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 30" width="30" height="30"><title>${esc(entry.label ?? entry.id)}</title><circle cx="15" cy="15" r="13" fill="${POI_DISC}" stroke="${entry.colour}" stroke-width="1.5"/>${mapIconMarkup(brand, entry.icon, { x: 6.5, y: 6.5, size: 17, colour: entry.colour })}</svg>\n`
}

/** One of the brand's markers on its own, as a 48 px SVG document centred on its point, showing `text` (a number or count) if given. */
export const mapMarkerSvg = (brand, id, { text = '' } = {}) => {
  const index = (brand.maps?.markers ?? []).findIndex((marker) => marker.id === id)
  if (index < 0) throw new Error(`${brand.name} has no map marker \`${id}\`.`)
  const marker = brand.maps.markers[index]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="48" height="48"><title>${esc(`${brand.name} / ${marker.label} map marker`)}</title><g font-family="sans-serif">${markerSvg(brand, marker, 24, 24, text)}</g></svg>\n`
}

/** A schematic map in one theme, as an SVG document of `WIDTH` × `HEIGHT`. */
export const mapPreviewSvg = (brand, id = defaultMapTheme(brand), { title = true } = {}) => {
  const theme = mapTheme(brand, id)
  if (!theme) throw new Error(`${brand.name} has no map theme \`${id}\`.`)
  const c = theme.colours
  const maps = brand.maps
  const labelFont = esc(face(brand, maps.fonts?.labels ?? 'body').stack ?? 'sans-serif')
  const uiFont = esc(face(brand, maps.fonts?.interface ?? 'body').stack ?? 'sans-serif')
  const halo = (size, weight, fill, x, y, text, extra = '', ring = c.halo) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" stroke="${ring}" stroke-width="3.5" stroke-linejoin="round" paint-order="stroke" ${extra}>${esc(text)}</text>`
  // Town blocks: a grid of residential land with buildings, cut by streets.
  const blocks = []
  const buildings = []
  for (let row = 0; row < 4; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      const x = 270 + col * 74
      const y = 150 + row * 70
      if ((row === 1 && col === 1) || (row === 2 && col === 3)) continue
      blocks.push(`<rect x="${x}" y="${y}" width="62" height="58" fill="${c.residential}"/>`)
      for (let k = 0; k < 4; k += 1) {
        const bx = x + 5 + (k % 2) * 29 + ((row + col + k) % 3)
        const by = y + 5 + Math.floor(k / 2) * 27
        buildings.push(`<rect x="${bx}" y="${by}" width="${22 - ((row * 3 + col + k) % 4) * 2}" height="${19 - ((row + k) % 3) * 2}" fill="${c.building}" stroke="${c.buildingLine}" stroke-width="1"/>`)
      }
    }
  }
  const streets = []
  for (let col = 0; col <= 5; col += 1) streets.push(`M${264 + col * 74} 140V436`)
  for (let row = 0; row <= 4; row += 1) streets.push(`M258 ${144 + row * 70}H648`)
  // Overlays in the two open blocks and beside the river.
  const spots = [[344, 220, 62, 58], [492, 290, 62, 58], [150, 380, 90, 56], [690, 150, 70, 48]]
  const overlays = (maps.overlays ?? []).slice(0, spots.length).map((overlay, index) => {
    const own = theme.overlays[overlay.id]
    const [x, y, w, h] = spots[index]
    const lines = own.outline ? `<g fill="none" stroke="${own.outline}" stroke-width="1.5"><rect x="${x + 5}" y="${y + 5}" width="${w - 10}" height="${h - 10}"/><line x1="${x + w / 2}" y1="${y + 5}" x2="${x + w / 2}" y2="${y + h - 5}"/><circle cx="${x + w / 2}" cy="${y + h / 2}" r="${Math.min(w, h) / 6}"/></g>` : ''
    const badge = overlay.icon ? `<circle cx="${x + w - 2}" cy="${y + 2}" r="11" fill="${POI_DISC}" stroke="${own.colour}" stroke-width="1.5"/>${mapIconMarkup(brand, overlay.icon, { x: x + w - 10, y: y - 6, size: 16, colour: own.colour })}` : ''
    return `<g><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${own.colour}" fill-opacity="${own.opacity}"/>${lines}${badge}</g>`
  })
  // Areas: nested outlines around the town, the first one the selected area.
  const areaShapes = ['M300 176L500 160L560 260L520 360L330 380L290 280Z', 'M240 120L660 110L700 300L640 470L230 460L200 250Z']
  const areas = (maps.areas ?? []).slice(0, areaShapes.length).map((area, index) => {
    const own = theme.areas[area.id]
    const dash = area.dash?.length ? ` stroke-dasharray="${area.dash.map((value) => value * (area.width ?? 2)).join(' ')}"` : ''
    return `<path d="${areaShapes[index]}" fill="${own.fill ?? 'none'}" fill-opacity="${own.fill ? area.fillOpacity ?? 0.12 : 0}" stroke="${own.stroke}" stroke-width="${area.width ?? 2}" stroke-opacity="${area.opacity ?? 1}"${dash} stroke-linejoin="round"/>`
  })
  // Map icons as places of interest: each in its colour on a halo disc.
  const poiSpots = [[190, 240], [700, 230], [565, 515], [130, 515], [720, 420], [380, 470]]
  const pois = mapIcons(brand).slice(0, poiSpots.length).map((entry, index) => {
    const [x, y] = poiSpots[index]
    return `<g><circle cx="${x}" cy="${y}" r="13" fill="${POI_DISC}" stroke="${entry.colour}" stroke-width="1.5"/>${mapIconMarkup(brand, entry.icon, { x: x - 8.5, y: y - 8.5, size: 17, colour: entry.colour })}</g>`
  })
  const markerSpots = [[372, 200], [520, 250], [612, 196], [302, 330], [430, 404], [580, 410]]
  const markers = (maps.markers ?? []).slice(0, markerSpots.length).map((marker, index) => markerSvg(brand, marker, ...markerSpots[index], marker.shape === 'cluster' ? 12 + index : index + 1))
  const rampId = (maps.ramps ?? [])[0]?.id
  const stops = rampId ? theme.ramps[rampId] : []
  const legend = stops.length ? `<g transform="translate(24 ${HEIGHT - 70})"><rect width="${Math.max(170, stops.length * 40 + 24)}" height="50" rx="6" fill="${c.ground}" fill-opacity="0.92" stroke="${c.roadCasing}"/><text x="12" y="18" font-family="${uiFont}" font-size="11" fill="${c.labelStrong}">${esc(maps.ramps[0].label ?? rampId)}</text>${stops.map((stop, index) => `<rect x="${12 + index * 40}" y="26" width="38" height="12" fill="${stop}"/>`).join('')}</g>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" width="${WIDTH}" height="${HEIGHT}" role="img" aria-label="${esc(`${brand.name} map theme ${theme.label}: schematic preview`)}">
<title>${esc(`${brand.name} · ${theme.label} map theme`)}</title>
<rect width="${WIDTH}" height="${HEIGHT}" fill="${c.ground}"/>
<path d="M0 0H210C180 60 120 90 90 150C60 210 40 240 0 250Z" fill="${c.wood}"/>
<path d="M60 300C110 280 180 300 200 340C215 380 170 420 110 420C70 420 40 380 40 350C40 325 45 308 60 300Z" fill="${c.park}"/>
<path d="M560 60C575 30 640 25 670 50C690 70 680 105 640 112C600 118 550 95 560 60Z" fill="${c.park}"/>
<path d="M${WIDTH} 0V${HEIGHT}H620C660 560 720 540 760 500C800 460 790 420 820 380C850 340 880 330 870 280C860 230 800 220 800 170C800 120 850 90 860 0Z" fill="${c.water}"/>
<path d="M0 470C80 460 120 500 200 492C280 484 330 520 420 520C520 520 560 470 640 470C700 470 720 500 760 500" fill="none" stroke="${c.waterway}" stroke-width="7" stroke-linecap="round"/>
${blocks.join('')}
${overlays.join('')}
${buildings.join('')}
<path d="M0 548C200 530 300 560 470 548" fill="none" stroke="${c.rail}" stroke-width="2"/>
<path d="M0 548C200 530 300 560 470 548" fill="none" stroke="${c.rail}" stroke-width="5" stroke-dasharray="1 10"/>
<path d="${streets.join('')}" fill="none" stroke="${c.roadCasing}" stroke-width="7"/>
<path d="${streets.join('')}" fill="none" stroke="${c.roadMinor}" stroke-width="5"/>
<path d="M0 100C140 120 240 150 330 214C420 280 560 300 760 330C800 336 820 340 830 345" fill="none" stroke="${c.roadCasing}" stroke-width="13" stroke-linecap="round"/>
<path d="M0 100C140 120 240 150 330 214C420 280 560 300 760 330C800 336 820 340 830 345" fill="none" stroke="${c.roadMajor}" stroke-width="9" stroke-linecap="round"/>
<path d="M450 0C440 120 470 200 460 290C452 370 470 470 480 ${HEIGHT}" fill="none" stroke="${c.roadCasing}" stroke-width="11"/>
<path d="M450 0C440 120 470 200 460 290C452 370 470 470 480 ${HEIGHT}" fill="none" stroke="${c.roadMajor}" stroke-width="7"/>
<path d="M120 0C130 160 60 260 20 ${HEIGHT}" fill="none" stroke="${c.boundary}" stroke-width="2" stroke-dasharray="10 4 2 4"/>
${areas.join('')}
<g font-family="${labelFont}">
${halo(26, 700, c.labelStrong, 300, 120, maps.preview?.city ?? 'Riverside')}
${halo(13, 400, c.label, 545, 357, maps.preview?.district ?? 'Old Market')}
${halo(13, 400, c.label, 82, 365, maps.preview?.park ?? 'Commons Park', 'text-anchor="middle"')}
${halo(16, 400, c.waterLabel, 880, 470, maps.preview?.water ?? 'Bay', 'text-anchor="middle" font-style="italic"', c.water)}
${halo(11, 400, c.label, 60, 140, 'Ring Road', 'transform="rotate(8 60 140)"')}
</g>
<g font-family="${uiFont}">
${pois.join('')}
${markers.join('\n')}
${legend}
${title ? `<text x="${WIDTH - 16}" y="${HEIGHT - 14}" text-anchor="end" font-size="11" fill="${theme.dark ? '#FFFFFF' : '#000000'}" fill-opacity="0.55">${esc(`${theme.label} · schematic preview, not real geography`)}</text>` : ''}
</g>
</svg>
`
}
