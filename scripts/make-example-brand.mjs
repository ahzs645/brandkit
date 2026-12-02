// Regenerates brands/northwind/brand.json: an example brand made entirely by the starter, to show
// that nothing in the engine is particular to any one brand.
//
//   node scripts/make-example-brand.mjs

import { extendBrandPatterns } from './brands/pattern-collections.mjs'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createStarterBrand, STARTER_FONTS } from '../src/engine/starter.js'
import { loadBrandFontsFromDisk } from '../src/fonts/node.js'

const folder = new URL('../brands/northwind/', import.meta.url).pathname
mkdirSync(folder, { recursive: true })
const fonts = await loadBrandFontsFromDisk({ fonts: STARTER_FONTS }, folder)
const brand = createStarterBrand({ name: 'northwind', tagline: 'Steady progress, clearly made.', parent: 'nw' }, fonts)
await extendBrandPatterns(brand, folder)
// Map styling (docs/brand-schema.md, Maps): a light and a dark basemap theme in the brand's
// greens, one overlay, markers, an outlined area and a ramp, to show the Maps tab.
brand.maps = {
  note: 'Example map styling: the brand\'s greens on a quiet basemap.',
  basemap: { name: 'OpenFreeMap Positron', style: 'https://tiles.openfreemap.org/styles/positron', schema: 'openmaptiles', attribution: '© OpenMapTiles © OpenStreetMap contributors' },
  default: 'paper',
  fonts: { labels: 'body', interface: 'body' },
  themes: [
    { id: 'paper', label: 'Paper', use: 'The default: warm paper ground, pale water, white roads.',
      colours: { ground: 'paper', water: '#C9DEE3', park: 'light', wood: '#C3DCD2', residential: '#EFECE5', building: '#E6E2D9', buildingLine: '#D9D4C9', roadMajor: 'white', roadMinor: '#E7E3DA', roadCasing: '#D9D4C9', boundary: '#9DB5AC', label: 'muted', labelStrong: 'ink', halo: 'paper', waterLabel: '#3E6F7A' } },
    { id: 'night', label: 'Night', dark: true, use: 'Presentations on dark slides.',
      colours: { ground: '#152320', water: '#0E2A30', park: '#1C3A33', residential: '#1A2B27', building: '#22352F', roadMajor: '#CFE4DC', roadMinor: 'rgba(207,228,220,0.35)', roadCasing: 'rgba(0,0,0,0.35)', boundary: 'rgba(207,228,220,0.45)', label: '#B8C9C2', labelStrong: 'white', halo: '#0B1513', waterLabel: '#8FC1CC' },
      overlays: { parks: { colour: '#3F8F7C' } }, areas: { selected: 'light' } }
  ],
  overlays: [
    { id: 'parks', label: 'Playing fields', colour: 'primary', opacity: 0.35, outline: 'white', classes: ['pitch', 'playground'], minzoom: 12, note: 'Fields and playgrounds near a site.' }
  ],
  markers: [
    { id: 'site', label: 'Site', shape: 'circle', fill: 'primary', stroke: 'white', meaning: 'A place the brand works.' },
    { id: 'cluster', label: 'Group of sites', shape: 'cluster', fill: 'ink', stroke: 'white', meaning: 'Several sites close together; it opens on selection.' }
  ],
  areas: [
    { id: 'selected', label: 'Selected area', stroke: 'primary', width: 3, fill: 'primary', fillOpacity: 0.1, use: 'The area a panel describes.' }
  ],
  ramps: [
    { id: 'reach', label: 'Sites per region', stops: ['light', '#7FB3A3', 'primary'], use: 'Counts by region, light to dark.' }
  ],
  // The live map in the Maps tab: where it opens and the sample places it marks.
  preview: {
    center: [-123.3656, 48.4222], zoom: 13.6,
    places: [
      { label: 'Harbour office', at: [-123.3699, 48.4246], marker: 'site' },
      { label: 'Park field', at: [-123.3633, 48.4128], marker: 'site' },
      { label: 'Downtown sites', at: [-123.3621, 48.4284], marker: 'cluster' }
    ]
  },
  rules: [
    { title: 'Attribution', text: 'Keep the basemap\'s attribution on every map.' }
  ]
}
writeFileSync(`${folder}brand.json`, `${JSON.stringify(brand, null, 2)}\n`)
console.log(`brands/northwind/brand.json: ${brand.families.length} families, ${brand.templates.length} templates, ${brand.guide.pages.length} guide pages`)
