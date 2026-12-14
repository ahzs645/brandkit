// Use the same workflows in every studio. These are editable starting points
// when a brand supplies no designs. Northwind also ships the plain JSON so
// authors can copy a complete example without importing this module.
import { legibleGround, logoFor } from './device-artwork.js'
import { brandColours, wrapColours } from './vehicle-artwork.js'

const bothSides = (width, offset = 0, v = 0) => ({
  left: { u: -offset, v, width, rotation: 0 },
  right: { u: offset, v, width, rotation: 0 }
})

export const vehicleExamples = (brand, logos) => {
  if (!logos.length) return []
  const colours = wrapColours(brand)
  const white = legibleGround(logos, '#ffffff')
  const paper = legibleGround(logos, '#f3f2ee')
  const primary = legibleGround(logos, brandColours(brand)[0] ?? '#253548')
  const logo = (ground) => logoFor(logos, ground, true).id
  return [
    {
      id: 'field-service', label: 'Field service', description: 'Pickup · fleet lettering on both doors',
      model: 'pickup', paint: white, lettering: { fleet: { logo: logo(white) } }, placements: bothSides(0.98, .315),
      wrap: { coverage: 'rear', graphic: 'sweep', colours }
    },
    {
      id: 'client-visits', label: 'Client visits', description: 'Model 3 · front doors',
      model: 'model-3', paint: primary, lettering: { logo: logo(primary) }, placements: bothSides(.885, .345), backdrop: '#e7eeed'
    },
    {
      id: 'event-team', label: 'Event team', description: 'Compact SUV · rear stripes and side logos',
      model: 'compact', paint: paper, lettering: { logo: logo(paper) }, placements: bothSides(0.76, 0.536),
      wrap: { coverage: 'rear', graphic: 'stripes', colours }
    },
    {
      id: 'site-crew', label: 'Site crew', description: 'Sprinter · cargo panels and hood',
      model: 'sprinter-144', paint: white, lettering: { logo: logo(white) }, backdrop: '#d9e3eb',
      placements: {
        'left-body': { u: .305, v: 0, width: 1.775, rotation: 0 },
        'right-body': { u: .572, v: 0, width: 1.775, rotation: 0 },
        hood: { u: 0, v: 0, width: .84, rotation: 0 },
        rear: { u: .217, v: .08, width: .89, rotation: 0 }
      }
    }
  ]
}

export const apparelExamples = (brand, logos) => {
  if (!logos.length) return []
  const primary = legibleGround(logos, brandColours(brand)[0] ?? '#253548')
  const dark = legibleGround(logos, '#202832')
  const logo = (ground) => logoFor(logos, ground, true).id
  const natural = legibleGround(logos, '#f5f3ee')
  const symbols = logos.filter((entry) => entry.id.startsWith('symbol/'))
  const badge = (ground) => logoFor(symbols.length ? symbols : logos, ground, false).id
  return [
    {
      id: 'field-service', label: 'Field service', description: 'Hoodie · chest embroidery',
      product: 'zip-hoodie', colour: primary, layers: [
        { name: 'Brand lockup', area: 'left-chest', width: 92, logo: logo(primary), method: 'embroidery' }
      ]
    },
    {
      id: 'client-visits', label: 'Client visits', description: 'Polo · chest and sleeve',
      product: 'polo', colour: natural, layers: [
        { name: 'Chest logo', area: 'left-chest', width: 82, logo: logo(natural), method: 'embroidery' },
        { name: 'Sleeve badge', area: 'left-sleeve', width: 36, logo: badge('#eeeade'), method: 'patch' }
      ]
    },
    {
      id: 'event-team', label: 'Event team', description: 'T-shirt · centre and back prints',
      product: 't-shirt', colour: primary, layers: [
        { name: 'Front print', area: 'front', width: 235, logo: logo(primary), method: 'print' },
        { name: 'Back badge', area: 'back', width: 105, logo: badge(primary), method: 'dtf', y: -28 }
      ]
    },
    {
      id: 'site-crew', label: 'Site crew', description: 'Hoodie · back print and chest patch',
      product: 'zip-hoodie', colour: dark, backdrop: 'outdoor', layers: [
        { name: 'Back print', area: 'back', width: 240, logo: logo(dark), method: 'print' },
        { name: 'Chest patch', area: 'right-chest', width: 54, logo: badge('#eeeade'), method: 'patch' }
      ]
    }
  ]
}

export const deviceExamples = () => [
  { id: 'field-service', label: 'Field service', description: 'Desktop, tablet and phone', preset: 'three-screens', canvas: '16:9', background: '#ffffff', slots: [{ device: 'monitor-27' }, { device: 'tablet-11' }, { device: 'phone-island' }] },
  { id: 'client-visits', label: 'Client visits', description: 'Laptop and phone · presentation', preset: 'laptop-phone', canvas: '4:3', background: '#f5f3ee', slots: [{ device: 'laptop-14' }, { device: 'phone-punch' }] },
  { id: 'event-team', label: 'Event team', description: 'Three phones · square post', preset: 'three-phones', canvas: '1:1', background: '#dce8e5', slots: [{ device: 'phone-island' }, { device: 'phone-punch' }, { device: 'phone-compact' }] },
  { id: 'site-crew', label: 'Site crew', description: 'Landscape tablet · transparent', preset: 'single', canvas: 'fit', background: 'transparent', slots: [{ device: 'tablet-11', turned: true }] }
]
