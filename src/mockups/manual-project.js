import { pickupRearMarks } from './c10.js'
import { freightProject } from './freight-project.js'
import { FREIGHT, freightColours } from './freight.js'
import { plateFor } from './manual-fleet.js'
import { SCHEMA, defaultWrap } from './vehicle-layout.js'

// Match the panel, reading direction and number position of the reference.
// The same anchors also accept an active brand's wider horizontal lockup.
const isEquipment = (id) => /^v1[67]-/.test(id)
// Body fills of the reconstructed illustrations. G16/G17 and the colour
// Vehicle Manual show the same vehicles with different paint and trim.
export const manualPaint = (model, page) => {
  const general = page.startsWith('G')
  const paint = model === 'v15-trailer' ? '#e3e7df' : isEquipment(model) ? '#f4df00' : general ? freightColours.cab : '#ce222c'
  const cargo = { V03: '#e8ebe3', V12: '#e3e5df', V13: '#dce0d9', V14: '#d9dedb' }
  return model === 'semi' || model === 'g17-box'
    ? { paint, configuration: { cargoPaint: cargo[page] ?? '#fffef5' } }
    : { paint }
}

const markings = {
  'v16-backhoe': {
    unit: '7620-2108',
    sides: [
      ['', 0.298],
      ['-unit', 0.395],
      ['-body', 0.134]
    ]
  },
  'v17-compressor': {
    unit: '7620-2071',
    sides: [
      ['', 0.412],
      ['-unit', 0.516]
    ]
  },
  'v17-grader': {
    unit: '7620-2321',
    sides: [
      ['', 0.422],
      ['-unit', 0.52]
    ]
  },
  'v17-crawler': {
    unit: '7620-2176',
    sides: [
      ['', 0.287],
      ['-unit', 0.482]
    ],
    front: [
      [0.402, 0, 0.148],
      [0.5, 0, -0.176]
    ]
  },
  'g16-van': {
    unit: '8861-2102',
    sides: [
      ['', 0.305],
      ['-unit', 0.346],
      ['-body', 0.365]
    ],
    rear: [
      [0.246, -0.488, 0.043],
      [0.36, 0.419, 0.082]
    ]
  },
  'g17-pickup': {
    unit: '1660-1213',
    sides: [
      ['', 0.301],
      ['-unit', 0.429]
    ],
    rear: pickupRearMarks()
  },
  'g17-sedan': {
    unit: '8860-2105',
    sides: [
      ['', 0.262],
      ['-unit', 0.335]
    ],
    rear: [
      [0.189, -0.61],
      [0.34, 0.582]
    ]
  },
  'g17-box': {
    unit: '1604-2103',
    sides: [
      ['', 0.238],
      ['-unit', 0.448],
      ['-body', 0.562, 1.966, 0.625],
      ['-body', 0.703, -1.886, 0.844]
    ],
    rear: [
      [0.53, -0.635, 0.654],
      [0.67, 0.61, 0.861]
    ]
  },
  'v15-trailer': {
    unit: '2280-2008',
    sides: [
      ['', 0.624, 3.024, 0.868],
      ['', 0.87, -2.953, 1.01]
    ],
    rear: [
      [0.602, -0.526, 0.568],
      [0.719, 0.54, 0.715]
    ],
    front: [
      [0.591, -0.546, 0.895],
      [0.706, 0.556, 1.02]
    ]
  },
  'v15-flatbed': {
    unit: '2280-2008',
    sides: [
      ['', 0.48, -1.303],
      ['', 0.681, 0.701]
    ],
    rear: [null, [0.62, 0.385]]
  }
}
const placements = (model, logos) => {
  const { unit, sides, rear, front } = markings[model]
  const layers = []
  const variants = logos.filter((l) => !l.id.startsWith('symbol/'))
  const add = (area, [width, u = 0, v = 0], number) => {
    const dark =
      isEquipment(model) || model === 'v15-trailer' || (model === 'g17-box' && (area === 'rear' || area.endsWith('-body')))
    const logo =
      (variants.length ? variants : logos).find((item) => parseInt(item.ink.slice(1, 3), 16) < 150 === dark) ?? logos[0]
    layers.push({
      id: 'mark-' + (layers.length + 1),
      name: number ? 'Unit number' : area.endsWith('body') || area === 'rear' ? 'Provincial signature' : 'Door signature',
      model,
      area,
      visible: true,
      locked: false,
      placement: { u, v, width, rotation: 0 },
      artwork: {
        kind: number ? 'unit' : 'logo',
        logo: logo?.id ?? '',
        tagline: number ? unit : '',
        website: '',
        upload: null,
        file: ''
      }
    })
  }
  for (const hand of ['left', 'right'])
    for (const [i, [suffix, width, u = 0, v]] of sides.entries()) {
      add(hand + suffix, [width, hand === 'left' || model === 'v15-flatbed' ? u : -u, v], i % 2 === 1)
    }
  rear?.forEach((entry, i) => {
    if (entry) add('rear', entry, i === 1)
  })
  front?.forEach((entry, i) => {
    if (entry) add('front', entry, i === 1)
  })
  return {
    schema: SCHEMA,
    model,
    backdrop: 'studio',
    wrap: defaultWrap(),
    layers,
    selectedLayerId: layers[0].id
  }
}

export const manualProject = (model, logos, plateId, marks) => {
  const source = plateFor(model, plateId)
  if (!source) throw new Error('Unknown manual vehicle.')
  // Freight models already carry independently editable lettering areas.
  const project = FREIGHT[model]
    ? freightProject(model, logos.length ? logos : [{ id: '', ink: '#ffffff' }])
    : placements(model, logos)
  Object.assign(project, manualPaint(model, source.page))
  project.manualView = source.id
  project.camera = source.camera
  if (!marks && !logos.length) {
    project.layers = []
    project.selectedLayerId = null
    return project
  }
  if (marks) {
    const red = source.page.startsWith('V')
    for (const layer of project.layers) {
      const cargo = layer.area.endsWith('body') || ['rear', 'front'].includes(layer.area) || model === 'v15-trailer'
      const number = layer.artwork.kind === 'unit'
      const mark = marks[(cargo ? 'body' : 'door') + (number ? 'Unit' : 'Logo')]
      if (!mark) continue
      const { upload, label } = mark
      layer.name = label
      layer.artwork = { ...layer.artwork, kind: 'upload', upload, tagline: '', website: '' }
      layer.aspect = upload.aspect
      if (model === 'g17-pickup' && red && layer.area === 'rear') {
        const [width, u, v] = pickupRearMarks(true)[Number(number)]
        layer.placement = { u, v, width, rotation: 0 }
      }
      if (model === 'semi' || model === 'tractor') {
        if (!cargo && !number) layer.placement.width = 0.367
        if (cargo && !number && layer.area.endsWith('body')) {
          layer.placement.width = 0.785
          layer.placement.u += Math.sign(layer.placement.u) * 0.325
          layer.placement.v -= 0.14
        }
      }
    }
    if (model === 'g17-pickup' && red && marks.reflectors) {
      const { upload } = marks.reflectors
      project.layers.push({
        id: 'tailgate-reflectors',
        name: 'Tailgate reflectors',
        model,
        area: 'tailgate',
        visible: true,
        locked: false,
        placement: { u: 0, v: 0, width: 1.531, rotation: 0 },
        aspect: upload.aspect,
        artwork: { kind: 'upload', logo: '', tagline: '', website: '', file: '', upload }
      })
    }
  }
  return project
}
