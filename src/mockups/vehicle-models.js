// The vehicles a mockup can use. Each names the material its painted body uses (artwork is
// projected only onto that, so glass, lights and trim stay clear), how to turn it to face the
// way the prepared areas expect, and the credit its licence asks for. Licences: models/NOTICES.md.
// Configurable work trucks have their own picker outside the imported vehicle catalogue.
// Catalogue images are rendered from the corresponding imported GLB.

import { vehicleLayout } from './vehicle-layout.js'
import { FRONTS } from './brand-vehicles.js'
import { brandVehicle, brandVehicleIds } from './vehicle-registry.js'

const freightModel = (id, label, note, page, sha256) => ({
  label, note, sha256, paint: 'paint', glass: 'glass', rotation: 0,
  group: 'Freight', category: 'Freight', fidelity: 'reference',
  assetVersion: id + '/1', surfaceVersion: id + '/1',
  // The manual page it was drawn from. Only the Province's own brand shows it.
  manualPage: page,
  title: (page.startsWith('V') ? 'BC Vehicle Manual · ' : 'BC General Manual · ') + page, creator: 'Brandkit', creditRequired: false,
  source: 'https://projects.ahmadjalil.com/PofBC/?view=guides&guide=' + (page.startsWith('V') ? 'vehicle' : 'general') + '&page=' + page
})

export const VEHICLE_MODELS = Object.freeze({
  pickup: Object.freeze({
    url: new URL('./models/crew-cab-pickup.glb', import.meta.url).href,
    thumbnail: new URL('./models/previews/pickup/angle.png', import.meta.url).href,
    paint: 'paint', glass: 'glass.001', rotation: 0,
    group: 'Pickups', label: 'Crew-cab pickup', note: 'An imported pickup with its original open bed and retractable tonneau components.',
    category: 'Pickup', cab: 'Crew cab', fidelity: 'generic', configurable: true,
    assetVersion: 'innerscene-crew-cab-tonneau/1', surfaceVersion: 'innerscene-crew-cab/1',
    title: 'Crew cab pickup with tonneau cover', creator: 'Innerscene',
    licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    source: 'https://www.innerscene.com/tools/library/3d-parts/crew-cab-pickup-with-tonneau-cover-059c14f0',
    creditRequired: false,
    sha256: 'faa7a63c8cde051e41b3c90d3d9afc1afb25e60735f5b4508c401554eaa84fb2'
  }),
  'sprinter-144': Object.freeze({
    url: new URL('./models/sprinter-144.glb', import.meta.url).href,
    thumbnail: new URL('./models/sprinter-144.webp', import.meta.url).href,
    paint: 'paint', glass: 'glass', rotation: 0, group: 'Vans', category: 'Van',
    label: 'Sprinter · 144″ high roof', note: 'Mercedes-Benz Sprinter cargo van study, with two cab doors and tall cargo panels.',
    fidelity: 'reference', assetVersion: 'sprinter-144/1', surfaceVersion: 'sprinter-144/1',
    title: 'Mercedes-Benz Sprinter reference', creator: 'Brandkit', creditRequired: false,
    source: 'https://www.mbvans.com/en/sprinter/cargo-van',
    sha256: 'd853266eed16a78a1b05fc7b7edf73282b6ca0bf684d1d48455cf1ed9fa9ced6'
  }),
  'model-3': Object.freeze({
    url: new URL('./models/model-3.glb', import.meta.url).href,
    thumbnail: new URL('./models/model-3.webp', import.meta.url).href,
    paint: 'paint', glass: 'glass', rotation: 0, group: 'Cars', category: 'Car',
    label: 'Model 3 · electric sedan', note: 'Tesla Model 3 reference with a glass roof and low doors.',
    fidelity: 'reference', assetVersion: 'model-3/1', surfaceVersion: 'model-3/1',
    title: 'Tesla Model 3 reference', creator: 'Brandkit', creditRequired: false,
    source: 'https://www.tesla.com/ownersmanual/model3/en_us/GUID-56562137-FC31-4110-A13C-9A9FC6657BF0.html',
    sha256: '8a17a51f26150bda454a09c54291488723d5375da69fc8c12c9770ff2d263c9e'
  }),
  shc: Object.freeze({
    url: new URL('./models/shc-hatchback.glb', import.meta.url).href,
    thumbnail: new URL('./models/previews/shc/angle.png', import.meta.url).href,
    paint: 'grey_car_paint', glass: 'Main_Glass', rotation: 0,
    group: 'Cars', label: 'Four-door hatchback', note: 'A compact four-door car.',
    category: 'Car', fidelity: 'generic', assetVersion: 'shc/1', surfaceVersion: 'generic-car/1',
    title: 'SHC MC Free Promotion Car', creator: 'denniswoo1993 / SHCreations',
    licence: 'CC BY 4.0', licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    source: 'https://sketchfab.com/3d-models/shc-mc-free-promotion-car-cfaabdec76a74b68a48ba5657b6d9aee',
    // Its licence asks for credit wherever it appears, so an exported image carries one.
    creditRequired: true,
    sha256: 'df94869005bf592265f41360b7af16bb5268af7df87adfaed5e5d9b4029337f3'
  }),
  suv: Object.freeze({
    url: new URL('./models/suv-original.glb', import.meta.url).href,
    thumbnail: new URL('./models/previews/suv/angle.png', import.meta.url).href,
    paint: 'green', rotation: -Math.PI / 2,
    group: 'Cars', label: 'Lightweight SUV', note: 'A simple SUV that loads quickly.',
    category: 'SUV', fidelity: 'generic', assetVersion: 'suv/1', surfaceVersion: 'generic-car/1',
    title: 'SUV', creator: 'Innerscene',
    licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    source: 'https://www.innerscene.com/tools/library/3d-parts/suv-dc972cab',
    creditRequired: false,
    sha256: 'e6a2b224460aeffec6fe87d549251ccb68f8febc19fa80465a39735ed342fd9c'
  }),
  compact: Object.freeze({
    url: new URL('./models/generic-compact-suv.glb', import.meta.url).href,
    thumbnail: new URL('./models/previews/compact/angle.png', import.meta.url).href,
    paint: 'paint', rotation: 0,
    group: 'Cars', label: 'Compact SUV', note: 'More detailed bodywork; it takes a moment to load.',
    category: 'SUV', fidelity: 'generic', assetVersion: 'compact/1', surfaceVersion: 'generic-car/1',
    title: 'Generic compact SUV', creator: 'Innerscene',
    licence: 'CC0', licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
    source: 'https://www.innerscene.com/tools/library/3d-parts/generic-compact-suv-9f157ee5',
    creditRequired: false,
    sha256: 'fd08e2f12559e0c49b65a79e8c9fb3d3811b2109475c219af48a9be466612d3b'
  }),
  // Begin period fleet
  'g16-van': Object.freeze({
    url: new URL('./models/g16-van.glb', import.meta.url).href,
    thumbnail: new URL('./models/g16-van.webp', import.meta.url).href,
    ...freightModel('g16-van', '1977 panel van', 'Rolled fenders, divided cab windows, a right sliding door and twin rear windows.', 'G16', '773283a256e1bed984de0887a1b822aa01b9f7fadf9c72c9c2f0534855915dc7'),
    group: '1977 manuals', category: 'Van'
  }),
  'g17-pickup': Object.freeze({
    url: new URL('./models/g17-pickup.glb', import.meta.url).href,
    // Satin paint keeps the upper gate legible as its rolled shoulder
    // catches the studio lights in the straight rear view.
    paintFinish: { roughness: 0.67, clearcoat: 0.1, clearcoatRoughness: 0.55, envMapIntensity: 0.45 },
    thumbnail: new URL('./models/g17-pickup.webp', import.meta.url).href,
    ...freightModel('g17-pickup', '1977 pickup · Chevrolet C10', 'Fleetside long bed with rolled shoulders, flared arches and a divided rear window.', 'G17', 'b5195dd5a0cb6c02ac1ea16001f503bfa764070f5473695a4c48f6b77040305b'),
    group: '1977 manuals', category: 'Pickup'
  }),
  'g17-sedan': Object.freeze({
    url: new URL('./models/g17-sedan.glb', import.meta.url).href,
    thumbnail: new URL('./models/g17-sedan.webp', import.meta.url).href,
    ...freightModel('g17-sedan', '1977 sedan', 'Four doors, dark vinyl roof and a long rear deck.', 'G17', 'd11b2a83de231e1f7b235c40549289a110212180818fd75e2e04e9f532ae3080'),
    group: '1977 manuals', category: 'Car'
  }),
  'g17-box': Object.freeze({
    url: new URL('./models/g17-box.glb', import.meta.url).href,
    thumbnail: new URL('./models/g17-box.webp', import.meta.url).href,
    ...freightModel('g17-box', '1977 box truck · Ford C-Series', 'Split windscreen, peaked visor, rounded fenders and ribbed cargo box.', 'G17', 'dc140492f5d04912c9e3a56550aafdca2e237b637dd2f380218a11b883872053'),
    group: '1977 manuals', category: 'Service vehicle'
  }),
  'v15-trailer': Object.freeze({
    url: new URL('./models/v15-trailer.glb', import.meta.url).href,
    thumbnail: new URL('./models/v15-trailer.webp', import.meta.url).href,
    ...freightModel('v15-trailer', 'Enclosed trailer', 'Short tandem trailer with a caster stand and two rear doors.', 'V15', '4270a3566272159d3cb3bf9e6de4bbb9aa5e90ecdfcee09e0660245813898bfd'),
    group: '1977 manuals', category: 'Freight'
  }),
  'v15-flatbed': Object.freeze({
    url: new URL('./models/v15-flatbed.glb', import.meta.url).href,
    thumbnail: new URL('./models/v15-flatbed.webp', import.meta.url).href,
    ...freightModel('v15-flatbed', 'Flatbed trailer', 'Low deck, tandem axles and caster landing gear.', 'V15', '1e41d81b9d253a2137e401afb4be52c6a54fce7a8546014049a5a3c6206eda5c'),
    group: '1977 manuals', category: 'Freight'
  }),
  // Begin equipment
  'v16-backhoe': Object.freeze({
    url: new URL('./models/v16-backhoe.glb', import.meta.url).href,
    thumbnail: new URL('./models/v16-backhoe.webp', import.meta.url).href,
    ...freightModel('v16-backhoe', 'Backhoe loader', 'Front bucket, glazed cab and folded rear excavator.', 'V16', 'bb51d57043822fd051c594c89a2ec7aed58a0d7d615ed56677048e15f783129d'),
    group: '1977 manuals', category: 'Equipment'
  }),
  'v17-compressor': Object.freeze({
    url: new URL('./models/v17-compressor.glb', import.meta.url).href,
    thumbnail: new URL('./models/v17-compressor.webp', import.meta.url).href,
    ...freightModel('v17-compressor', 'Towable compressor', 'Single-axle compressor with a drawbar and jockey wheel.', 'V17', '85e1c2c0f09b9a1ee803226a7613ebe0496586d172ba132f5f222bace78ad1b3'),
    group: '1977 manuals', category: 'Equipment'
  }),
  'v17-grader': Object.freeze({
    url: new URL('./models/v17-grader.glb', import.meta.url).href,
    thumbnail: new URL('./models/v17-grader.webp', import.meta.url).href,
    ...freightModel('v17-grader', 'Motor grader', 'Tandem drive wheels, an open operator station and an angled blade.', 'V17', 'afd69d432433b5447eff7ff816cb25110fe8cfbf619d3ab6b53f87e36984f1da'),
    group: '1977 manuals', category: 'Equipment'
  }),
  'v17-crawler': Object.freeze({
    url: new URL('./models/v17-crawler.glb', import.meta.url).href,
    thumbnail: new URL('./models/v17-crawler.webp', import.meta.url).href,
    ...freightModel('v17-crawler', 'Crawler tractor', 'Twin tracks, side console and front radiator.', 'V17', 'ef1093544b7b2553b869f363ebf31df8de83b3a8a0d2cb2541190071743916ab'),
    group: '1977 manuals', category: 'Equipment'
  }),
  'semi': Object.freeze({
    url: new URL('./models/semi.glb', import.meta.url).href,
    thumbnail: new URL('./models/semi.webp', import.meta.url).href,
    ...freightModel('semi', 'Tractor & trailer', 'Cab-over tractor with a 40 ft van semi-trailer and two tandem axle sets.', 'G16', '21443756f35723cc913c98783b70574073585ab1cd3a4b567ec782fbfe29221f')
  }),
  'tractor': Object.freeze({
    url: new URL('./models/tractor.glb', import.meta.url).href,
    thumbnail: new URL('./models/tractor.webp', import.meta.url).href,
    ...freightModel('tractor', 'Cab-over tractor', 'Highway tractor with a fifth wheel, shown uncoupled.', 'G16', 'cd45af69a1faddcb70663403fd07c8403c179f634ce43b32872e42f0039e04f8')
  }),
  'trailer': Object.freeze({
    url: new URL('./models/trailer.glb', import.meta.url).href,
    thumbnail: new URL('./models/trailer.webp', import.meta.url).href,
    ...freightModel('trailer', 'Highway trailer', 'Detached 40 ft van semi-trailer with landing legs down.', 'G16', 'b99258814fb9e5cc1a181e7470322faea99724bcbedfb1259eec8e0c1f358037')
  }),
  'box-truck': Object.freeze({
    url: new URL('./models/box-truck.glb', import.meta.url).href,
    thumbnail: new URL('./models/box-truck.webp', import.meta.url).href,
    ...freightModel('box-truck', 'Box truck', 'Rigid two-axle van truck with a fixed cargo body.', 'G17', 'ad2fa3a12b2d26a1bbb0dc95b3753cc08454157866ab59843e71a7192face7bb')
  }),
  'truck-canopy': Object.freeze({
    legacy: true,
    build: { back: 'canopy' }, paint: 'paint', glass: 'glass', rotation: 0,
    group: 'Work trucks', label: 'Work truck, canopy', note: 'A crew-cab pickup with a high work canopy on the bed.',
    category: 'Pickup', cab: 'Crew cab', fidelity: 'generic', configurable: true,
    assetVersion: 'generic-work-truck/1', surfaceVersion: 'generic-work-truck/1',
    title: 'Work truck', creator: 'brandkit', licence: 'drawn for brandkit',
    creditRequired: false
  }),
  'truck-service': Object.freeze({
    legacy: true,
    build: { back: 'service' }, paint: 'paint', glass: 'glass', rotation: 0,
    group: 'Work trucks', label: 'Work truck, service body', note: 'A crew-cab truck with a utility service body and ladder rack.',
    category: 'Service vehicle', cab: 'Crew cab', fidelity: 'generic', configurable: true,
    assetVersion: 'generic-work-truck/1', surfaceVersion: 'generic-work-truck/1',
    title: 'Work truck', creator: 'brandkit', licence: 'drawn for brandkit',
    creditRequired: false
  })
})

/** The length each vehicle is shown at, and so the scale of its areas and camera. */
export const lengthOf = (id) => vehicleLayout(id)?.length ?? 4.7

const made = new WeakMap()
/** What the studio and catalogue need to know of a vehicle: brandkit's, or the open brand's own. */
export const vehicleModel = (id) => {
  const entry = brandVehicle(id)
  if (!entry) return VEHICLE_MODELS[id]
  if (!made.has(entry)) {
    const { spec, base } = entry
    const shape = base ? VEHICLE_MODELS[base] : {
      paint: 'paint', glass: 'glass', rotation: FRONTS[spec.front ?? '-x'], file: spec.file, materials: spec.materials,
      fidelity: 'generic', title: spec.title ?? spec.label, creator: spec.creator ?? '', licence: spec.licence, licenceUrl: spec.licenceUrl, source: spec.source,
      creditRequired: Boolean(spec.creator) && /\bBY\b/i.test(spec.licence)
    }
    made.set(entry, Object.freeze({
      ...shape, own: true, base, stretch: entry.stretch, group: 'Your vehicles', label: spec.label, note: spec.note ?? '',
      category: spec.category ?? shape.category ?? 'Other', thumbnail: shape.thumbnail ?? null, thumbnailFile: spec.thumbnail ?? null,
      assetVersion: 'brand-vehicle/1', surfaceVersion: 'brand-vehicle/1', sha256: undefined
    }))
  }
  return made.get(entry)
}
export const isVehicle = (id) => Boolean(vehicleModel(id))
export const brandVehicleModels = () => brandVehicleIds().map((id) => [id, vehicleModel(id)])
