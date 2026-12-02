// Map styling (src/engine/maps.js): brand.maps validated, its themes resolved, an OpenMapTiles
// style recoloured, the kit's MapLibre module kept in step with the engine, and the kit's files.

import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { planKit, validateBrand } from '../src/engine/index.js'
import { inPack } from '../src/engine/packs.js'
import { mapIconSvg, mapIcons, mapImages, mapMarkerSvg, MAP_SLOTS, defaultMapTheme, hasMaps, mapPreviewSvg, mapProblems, mapReadme, mapThemeModule, mapThemes, mapTokens, themeMapStyle } from '../src/engine/maps.js'

const northwind = JSON.parse(readFileSync(new URL('../brands/northwind/brand.json', import.meta.url), 'utf8'))
const withMaps = (maps) => ({ ...structuredClone(northwind), maps })

// A cut-down OpenMapTiles style, with the layer ids and source layers Positron uses.
const STYLE = {
  version: 8,
  name: 'Positron',
  sources: { openmaptiles: { type: 'vector', url: 'https://tiles.example/planet' } },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#f2f3f0' } },
    { id: 'park', type: 'fill', source: 'openmaptiles', 'source-layer': 'park', paint: { 'fill-color': '#e6e9e5' } },
    { id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water', paint: { 'fill-color': '#c2c8ca' } },
    { id: 'landcover_wood', type: 'fill', source: 'openmaptiles', 'source-layer': 'landcover', paint: { 'fill-color': '#dde2dc' } },
    { id: 'landuse_residential', type: 'fill', source: 'openmaptiles', 'source-layer': 'landuse', paint: { 'fill-color': '#eaeaea' } },
    { id: 'waterway', type: 'line', source: 'openmaptiles', 'source-layer': 'waterway', paint: { 'line-color': '#c2c8ca' } },
    { id: 'building', type: 'fill', source: 'openmaptiles', 'source-layer': 'building', paint: { 'fill-color': '#e0e0e0' } },
    { id: 'highway_major_casing', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', paint: { 'line-color': '#ccc', 'line-width': 3 } },
    { id: 'highway_major_inner', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', paint: { 'line-color': '#fff', 'line-width': 2 } },
    { id: 'highway_minor', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', paint: { 'line-color': '#eee' } },
    { id: 'railway', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', paint: { 'line-color': '#ddd' } },
    { id: 'boundary_country', type: 'line', source: 'openmaptiles', 'source-layer': 'boundary', paint: { 'line-color': '#aaa' } },
    { id: 'water_name', type: 'symbol', source: 'openmaptiles', 'source-layer': 'water_name', paint: { 'text-color': '#555' } },
    { id: 'place_city', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place', paint: { 'text-color': '#333' } },
    { id: 'place_suburb', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place', paint: { 'text-color': '#666' } }
  ]
}

test('the example brand has valid map styling, its default theme first', () => {
  assert.deepEqual(validateBrand(northwind), [])
  assert.ok(hasMaps(northwind))
  assert.equal(defaultMapTheme(northwind), 'paper')
  assert.equal(hasMaps({ ...northwind, maps: undefined }), false)
})

test('themes resolve palette keys and fill the slots they leave out', () => {
  const [paper, night] = mapThemes(northwind)
  assert.equal(paper.colours.ground, northwind.colours.paper)
  assert.equal(paper.colours.labelStrong, northwind.colours.ink)
  // Night gives no wood, waterway or building outline: each takes its fallback's colour.
  assert.equal(night.colours.wood, night.colours.park)
  assert.equal(night.colours.waterway, night.colours.water)
  assert.equal(night.colours.buildingLine, night.colours.building)
  for (const slot of MAP_SLOTS) assert.ok(night.colours[slot.key], `night has ${slot.key}`)
  // A theme's own overlay and area colours replace the brand's.
  assert.equal(paper.overlays.parks.colour, northwind.colours.primary)
  assert.equal(night.overlays.parks.colour, '#3F8F7C')
  assert.equal(night.overlays.parks.outline, '#FFFFFF')
  assert.equal(night.areas.selected.stroke, northwind.colours.light)
  assert.deepEqual(paper.ramps.reach, [northwind.colours.light, '#7FB3A3', northwind.colours.primary])
})

test('mistakes in maps are reported', () => {
  const base = structuredClone(northwind.maps)
  const problems = (change) => { const maps = structuredClone(base); change(maps); return mapProblems(withMaps(maps)) }
  assert.deepEqual(problems(() => {}), [])
  assert.match(problems((maps) => { maps.themes = [] }).join('\n'), /at least one theme/)
  assert.match(problems((maps) => { delete maps.themes[0].colours.water }).join('\n'), /`paper` needs a `water` colour/)
  assert.match(problems((maps) => { maps.themes[0].colours.lava = '#FF0000' }).join('\n'), /`lava`, which is not a basemap feature/)
  assert.match(problems((maps) => { maps.themes[0].colours.ground = 'sky-blue' }).join('\n'), /not a colour of the brand/)
  assert.match(problems((maps) => { maps.themes[1].overlays = { lakes: '#000000' } }).join('\n'), /overlay `lakes`, which is not in `maps.overlays`/)
  assert.match(problems((maps) => { maps.default = 'dusk' }).join('\n'), /theme `dusk`, which is not defined/)
  assert.match(problems((maps) => { maps.themes.push(structuredClone(maps.themes[0])) }).join('\n'), /listed twice/)
  assert.match(problems((maps) => { maps.markers[0].shape = 'star' }).join('\n'), /shape must be one of/)
  assert.match(problems((maps) => { maps.overlays[0].classes = [] }).join('\n'), /`classes` of land use/)
  assert.match(problems((maps) => { maps.ramps[0].stops = ['primary'] }).join('\n'), /two or more colours/)
  assert.match(problems((maps) => { maps.basemap.style = 'http://insecure.example/style.json' }).join('\n'), /https address/)
  assert.match(problems((maps) => { maps.fonts.labels = 'script' }).join('\n'), /not one of the brand's fonts/)
  // validateBrand reports them with the rest of the brand.
  assert.ok(validateBrand(withMaps({ themes: [{ id: 'x', colours: {} }] })).some((problem) => /needs a `ground` colour/.test(problem)))
})

test('a style is recoloured in a theme, with the overlays under buildings and roads', () => {
  const before = structuredClone(STYLE)
  const night = mapThemes(northwind)[1]
  const style = themeMapStyle(STYLE, northwind, 'night')
  assert.deepEqual(STYLE, before, 'the basemap style is not changed')
  const paint = (id) => style.layers.find((layer) => layer.id === id).paint
  assert.equal(paint('background')['background-color'], night.colours.ground)
  assert.equal(paint('water')['fill-color'], night.colours.water)
  assert.equal(paint('landcover_wood')['fill-color'], night.colours.wood)
  assert.equal(paint('landuse_residential')['fill-color'], night.colours.residential)
  assert.equal(paint('building')['fill-outline-color'], night.colours.buildingLine)
  assert.equal(paint('highway_major_casing')['line-color'], night.colours.roadCasing)
  assert.equal(paint('highway_major_inner')['line-color'], night.colours.roadMajor)
  assert.equal(paint('highway_major_inner')['line-width'], 2, 'other paint is kept')
  assert.equal(paint('highway_minor')['line-color'], night.colours.roadMinor)
  assert.equal(paint('railway')['line-color'], night.colours.rail)
  assert.equal(paint('boundary_country')['line-color'], night.colours.boundary)
  assert.equal(paint('water_name')['text-color'], night.colours.waterLabel)
  assert.equal(paint('water_name')['text-halo-color'], night.colours.water, 'water labels are haloed in the water')
  assert.equal(paint('place_city')['text-color'], night.colours.labelStrong)
  assert.equal(paint('place_suburb')['text-color'], night.colours.label)
  const ids = style.layers.map((layer) => layer.id)
  assert.deepEqual(ids.slice(5, 8), ['brand-parks', 'brand-parks-line', 'waterway'])
  assert.equal(paint('brand-parks')['fill-color'], '#3F8F7C')
  assert.equal(style.layers.find((layer) => layer.id === 'brand-parks').source, 'openmaptiles')
  assert.equal(style.metadata['brandkit:theme'], 'night')
  assert.throws(() => themeMapStyle(STYLE, northwind, 'dusk'), /no map theme `dusk`/)
})

test('the kit\'s MapLibre module recolours exactly as the engine does', async () => {
  const source = mapThemeModule({ brand: northwind })
  const module = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`)
  assert.equal(module.defaultTheme, 'paper')
  for (const { id } of mapThemes(northwind)) assert.deepEqual(module.themeStyle(STYLE, id), themeMapStyle(STYLE, northwind, id))
  assert.deepEqual(module.ramp('reach', ['get', 'count'], 0, 10), ['interpolate', ['linear'], ['get', 'count'], 0, northwind.colours.light, 5, '#7FB3A3', 10, northwind.colours.primary])
  // applyTheme recolours a loaded map in place.
  const set = []
  const map = { getStyle: () => themeMapStyle(STYLE, northwind, 'paper'), getLayer: () => true, setPaintProperty: (...args) => set.push(args) }
  module.applyTheme(map, 'night')
  assert.ok(set.some(([id, key, value]) => id === 'background' && key === 'background-color' && value === '#152320'))
  assert.ok(set.some(([id, key, value]) => id === 'brand-parks' && key === 'fill-color' && value === '#3F8F7C'))
})

test('the kit carries the map themes, in the website pack too', () => {
  const entries = planKit(northwind)
  const paths = entries.map((entry) => entry.path).filter((path) => path.startsWith('maps/'))
  assert.deepEqual(paths, ['maps/map-themes.json', 'maps/maplibre-theme.js', 'maps/README.md', 'maps/preview-paper.svg', 'maps/preview-night.svg', 'maps/markers/site.svg', 'maps/markers/cluster.svg'])
  assert.ok(entries.filter((entry) => entry.path.startsWith('maps/')).every((entry) => inPack(entry, 'web')))
  assert.equal(planKit({ ...northwind, maps: undefined }).some((entry) => entry.path.startsWith('maps/')), false)
  const tokens = mapTokens({ brand: northwind })
  assert.equal(tokens.schema, 'brandkit/map-themes/1')
  assert.equal(tokens.markers[0].fill, northwind.colours.primary)
  assert.match(mapReadme({ brand: northwind }), /\| Paper \(default\) \| `#F5F3EE`/)
})

test('the preview is drawn in the theme, the same every time', () => {
  const svg = mapPreviewSvg(northwind, 'night')
  assert.equal(svg, mapPreviewSvg(northwind, 'night'))
  assert.match(svg, /^<svg [^>]*viewBox="0 0 960 600"/)
  assert.ok(svg.includes('fill="#152320"'))
  assert.ok(svg.includes('Night · schematic preview'))
  assert.notEqual(svg, mapPreviewSvg(northwind, 'paper'))
})

// A brand with icons (brand.icons) can use them on its maps: as map icons, in markers and on overlays.
const withIcons = () => {
  const brand = structuredClone(northwind)
  brand.icons = { size: 24, attrs: { fill: 'none', stroke: 'currentColor', 'stroke-width': 1.75 }, items: [
    { id: 'school', content: '<path d="M3 21h18M5 21V10l7-4.5 7 4.5v11"/>' },
    { id: 'ball', content: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2" fill="currentColor"/>' }
  ] }
  brand.maps.icons = [{ icon: 'school', label: 'Schools', colour: 'primary', use: 'Schools near a site.' }, { id: 'match', icon: 'ball', label: 'Match days' }]
  brand.maps.markers[0].icon = 'ball'
  brand.maps.overlays[0].icon = 'school'
  return brand
}

test('map icons draw the brand\'s icons in their colours', async () => {
  const brand = withIcons()
  assert.deepEqual(validateBrand(brand), [])
  assert.deepEqual(mapIcons(brand).map((entry) => [entry.id, entry.colour]), [['school', brand.colours.primary], ['match', brand.colours.ink]])
  const svg = mapIconSvg(brand, 'school')
  assert.match(svg, /stroke="#1F4E46"/)
  assert.ok(!svg.includes('currentColor'))
  assert.match(mapIconSvg(brand, 'match'), /<circle cx="12" cy="12" r="2" fill="#14171A"\/>/)
  // A marker with an icon draws it in the marker's text colour, instead of a number.
  assert.match(mapMarkerSvg(brand, 'site'), /stroke="#FFFFFF" stroke-width="1.75"><circle cx="12" cy="12" r="9"\/><circle cx="12" cy="12" r="2" fill="#FFFFFF"\/>/)
  assert.deepEqual(Object.keys(mapImages(brand)), ['brand-icon-school', 'brand-icon-match', 'brand-marker-site', 'brand-marker-cluster'])
  const preview = mapPreviewSvg(brand, 'paper')
  assert.ok(preview.includes('<path d="M3 21h18M5 21V10l7-4.5 7 4.5v11"/>'), 'the preview places the map icons')
  const paths = planKit(brand).map((entry) => entry.path)
  assert.ok(paths.includes('maps/icons/school.svg') && paths.includes('maps/icons/match.svg'))
  const module = await import(`data:text/javascript;base64,${Buffer.from(mapThemeModule({ brand })).toString('base64')}`)
  assert.equal(module.images['brand-icon-school'], svg)
  assert.equal(typeof module.addIcons, 'function')
  assert.match(mapReadme({ brand }), /\| Schools \| `#1F4E46` \| Schools near a site. \|/)
})

test('map icons must name the brand\'s icons', () => {
  const brand = withIcons()
  brand.maps.icons.push({ icon: 'stadium', label: 'Stadiums' })
  brand.maps.markers[1].icon = 'trophy'
  brand.maps.icons[0].colour = 'not-a-colour'
  const problems = mapProblems(brand).join('\n')
  assert.match(problems, /Map icon `stadium` names icon `stadium`, which is not one of the brand's icons/)
  assert.match(problems, /Map marker `cluster` names icon `trophy`/)
  assert.match(problems, /Map icon `school`'s colour is `not-a-colour`/)
  assert.match(mapProblems({ ...northwind, maps: { ...northwind.maps, icons: [{ icon: 'school' }] } }).join('\n'), /not one of the brand's icons/)
})
