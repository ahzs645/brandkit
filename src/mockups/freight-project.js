import { SCHEMA, areasFor, defaultWrap } from './vehicle-layout.js'
import { freightSpec, freightColours } from './freight.js'

// Recreate the marking arrangements, never the historical seals. Body ink
// comes from the current brand's light and dark variants.
export const freightProject = (model, logos) => {
  const { cab, rigid, box } = freightSpec(model)
  const areas = areasFor(model)
  const layers = []
  const lightness = ({ ink }) =>
    [1, 3, 5].reduce((total, n, i) => total + parseInt(ink.slice(n, n + 2), 16) * [0.2126, 0.7152, 0.0722][i], 0)
  const marks = logos.filter((logo) => !logo.id.startsWith('symbol/'))
  const ordered = [...(marks.length ? marks : logos)].sort((a, b) => lightness(a) - lightness(b))
  const dark = ordered[0],
    light = ordered.find((entry) => lightness(entry) > 220) ?? ordered.at(-1)
  const add = (name, area, logo, width, u = 0, v = 0, unit = '') => {
    if (!logo) return
    layers.push({
      id: 'mark-' + (layers.length + 1),
      name,
      model,
      area,
      visible: true,
      locked: false,
      placement: { u, v, width, rotation: 0 },
      artwork: { kind: unit ? 'unit' : 'logo', logo: logo.id, tagline: unit, website: '', upload: null, file: '' }
    })
  }
  const number = rigid ? '1604-2103' : '7502-2005'
  for (const hand of ['left', 'right']) {
    if (cab) {
      add('Door logo', hand, light, 0.59)
      add('Cab number', hand + '-unit', light, 0.346, 0, 0, rigid ? number : '2280-2008')
    }
    if (box == null) continue
    const side = cab ? hand + '-body' : hand
    const { width, height } = areas[side]
    const end = (hand === 'left' ? 1 : -1) * (rigid ? -1 : 1)
    const markWidth = rigid ? 1.05 : 1.52
    add('Cargo logo', side, dark, markWidth, end * (width / 2 - 0.22 - markWidth / 2), height / 2 - 0.33)
    add('Cargo number', side, dark, 0.77, -end * (width / 2 - 0.56), height / 2 - 0.155, number)
  }
  for (const end of ['rear', 'front'])
    if (areas[end]) {
      add('Panel logo', end, dark, 0.56, -0.561, areas[end].height / 2 - 0.18)
      add('Panel number', end, dark, 0.59, 0.566, areas[end].height / 2 - 0.16, number)
    }
  return {
    schema: SCHEMA,
    model,
    paint: cab ? freightColours.cab : freightColours.cargo,
    layers,
    wrap: defaultWrap(),
    backdrop: 'studio',
    selectedLayerId: layers[0]?.id ?? null
  }
}
