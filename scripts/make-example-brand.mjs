// Regenerates brands/northwind/brand.json: a starter brand with example copy,
// pattern collections, map themes and mockup designs.
//
//   node scripts/make-example-brand.mjs

import { vehicleLogos } from '../src/mockups/vehicle-artwork.js'
import { apparelExamples, vehicleExamples, deviceExamples } from '../src/mockups/examples.js'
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
// Keep placeholders for editable template fields, but give readers a finished
// example without inventing a founder, designer, founding date or press office.
brand.about.mission = 'Northwind is a fictional field service team. Its crews help people plan site visits, follow the work and see what changed.'
brand.about.audience = 'For crews, event organisers and partners preparing material for a visit.'
brand.about.purpose = [
  'Use the full name on first contact. Reserve the symbol for small, familiar spaces such as a sleeve patch.',
  'Choose a dark mark on light surfaces and a white mark on deep green. Check the contrast at the size people will see.',
  'Check every side of a vehicle or garment before sharing a proof. Confirm final measurements with the supplier.'
]
brand.about.press = [
  { question: 'How do I write the name?', answer: 'Use {name} in lowercase in the logo. In running text, capitalise Northwind as a proper name.' },
  { question: 'Which logo goes in a partner listing?', answer: 'Use the horizontal name and symbol when space allows. For a square listing, use the stacked logo and keep the clear space around it.' },
  { question: 'Where can I find a publication file?', answer: 'Choose SVG for a website or PDF for a print layout. Use PNG when the publishing tool requires a raster image.' }
]
brand.logoStory = {
  text: 'The symbol is {derived.dotCount} equal shapes on a square grid. The two open corners give the dots a diagonal rhythm. On a sleeve, the symbol can stand alone. On a vehicle, the full name helps people recognise the team from a distance.',
  keyColour: 'primary'
}
// The rules a brand book adds (docs/guidebook.md). A few topics are left out on purpose, so the
// example also shows what standard advice looks like.
brand.guidance = {
  strategy: {
    vision: 'Every site visit goes the way the crew planned it.',
    positioning: 'The field team people call when the plan has to survive the weather.',
    idea: 'Steady progress.',
    personality: [{ title: 'Steady', text: 'We keep our promises, and say so early when we cannot.' }, { title: 'Clear', text: 'Plain words, one idea at a time.' }, { title: 'Practical', text: 'We bring the right tool, not the newest one.' }]
  },
  voice: {
    summary: 'We sound like a good crew lead: direct, calm and never in a hurry.',
    principles: [
      { title: 'Direct', text: 'Start with what the reader needs to do.', do: ['Meet at the north gate at 8.'], dont: ['Attendees are advised that a meeting point has been designated.'] },
      { title: 'Calm', text: 'Bad news gets the same even voice as good news.', do: ['Rain has moved the visit to Thursday.'], dont: ['Unfortunately, due to unforeseen circumstances…'] },
      { title: 'Helpful', text: 'End with the next step, and who to call.' }
    ],
    messages: ['Steady progress, clearly made.', 'Plan it, walk it, write it down.'],
    use: ['Site visit', 'Crew', 'Checked', 'Call us'],
    avoid: ['Deployment', 'Resources', 'Validated', 'Reach out']
  },
  naming: { text: 'The logo is in lowercase. In a sentence, Northwind is a name and takes a capital.', do: ['Northwind arrives at 8.', 'A Northwind crew'], dont: ['NORTHWIND arrives at 8.', 'A North Wind crew'] },
  clearSpace: { text: 'Leave the width of one dot empty on every side.', ratio: 0.31, measure: 'one dot of the symbol' },
  partners: { text: 'Match the two logos by eye, so neither looks larger.', separator: 'rule', names: ['Partner', 'Event organiser'], rules: ['Whoever leads the work comes first.', 'Keep both logos’ clear space.'] },
  proportions: { items: [{ colour: 'paper', share: 45 }, { colour: 'white', share: 20 }, { colour: 'primary', share: 20 }, { colour: 'light', share: 10 }, { colour: 'ink', share: 5 }] },
  device: { text: 'The dots can be cropped, enlarged and repeated.', do: ['Let the dots run off the edge.'], dont: ['Don’t set text over them.'] },
  decision: { steps: [{ question: 'Is there room for the full name?', yes: 'Use the horizontal logo.' }, { question: 'Is the space tall or square?', yes: 'Use the stacked logo.' }, { question: 'Is the name already nearby?', yes: 'Use the symbol alone.', logo: 'symbol', no: 'Ask before making something new.' }] },
  legal: { text: 'Northwind is a fictional brand made for this example.', approval: 'New uses go to the brand team before they are printed.' }
}
const logos = vehicleLogos(brand, fonts)
brand.vehicles = { liveries: vehicleExamples(brand, logos) }
brand.apparel = { designs: apparelExamples(brand, logos) }
brand.devices = { mockups: deviceExamples() }
writeFileSync(`${folder}brand.json`, `${JSON.stringify(brand, null, 2)}\n`)
console.log(`brands/northwind/brand.json: ${brand.families.length} families, ${brand.templates.length} templates, ${brand.guide.pages.length} guide pages`)
