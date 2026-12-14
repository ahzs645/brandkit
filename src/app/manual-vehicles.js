import { vehicleExamples } from '../mockups/examples.js'
import { vehicleLogos } from '../mockups/vehicle-artwork.js'
import { VEHICLE_MODELS } from '../mockups/vehicle-models.js'
import { MANUAL_VIEWS } from '../mockups/manual-fleet.js'

// Coordinates as percentages of the reconstructed pages. Each hotspot
// identifies the exact view as well as the vehicle. Links are grouped by
// model so keyboard users can also reach the complementary views.
const regions = {
  'G16-tractor': [5, 23, 59, 39],
  'G16-van-side': [36, 64.5, 61, 30.5],
  'G16-van-rear': [9, 64.5, 22.5, 30.5],
  'G17-pickup': [49, 3.6, 48, 32],
  'G17-car': [4.9, 22.5, 64.7, 34.2],
  'G17-truck-side': [33.8, 58.6, 63, 36.3],
  'G17-truck-rear': [8.2, 58.6, 20.6, 36.3],
  'V03-policy-tractor': [15.8, 41.1, 79.9, 53.9],
  'V06-car-perspective': [15.7, 35.7, 81.6, 44.5],
  'V07-car-rear': [7.9, 13.1, 25, 21],
  'V07-side-car': [1, 42.7, 93.3, 53.6],
  'V08-pickup-perspective': [19.1, 34.7, 74.1, 48.8],
  'V09-pickup-rear': [7.1, 9.1, 26.5, 28.5],
  'V09-pickup-side': [5.1, 45.2, 94, 49.4],
  'V10-van-perspective': [5.8, 47.1, 64.8, 47.1],
  'V11-van-rear': [7.7, 9.4, 22.8, 31.6],
  'V11-van-side': [4.6, 49.7, 89.5, 44.8],
  'V12-truck-perspective': [3.9, 44.9, 62.1, 50.5],
  'V13-cab-door': [7.9, 12.5, 22.9, 25.4],
  'V13-truck-rear': [9.6, 60.4, 19.3, 34.3],
  'V13-truck-side': [35.4, 60.6, 59.4, 34.3],
  'V14-tractor-trailer': [5.6, 53.6, 44, 38.9],
  'V14-cab': [49.6, 61, 14.4, 31.5],
  'V15-flatbed-rear': [5.3, 52.4, 13.9, 9.3],
  'V15-flatbed-side': [20, 52.7, 43.6, 9.3],
  'V15-trailer-rear': [5.2, 65.9, 14, 28.8],
  'V15-trailer-front': [30.9, 65.9, 13.8, 29],
  'V15-trailer-side': [52.7, 65.9, 41.6, 29.3],
  'V16-backhoe': [11.1, 39.5, 78.9, 53],
  'V17-compressor': [5.9, 27.4, 33, 17],
  'V17-grader': [46.2, 14.3, 48.5, 30.5],
  'V17-crawler-side': [5.7, 64, 40.8, 30.2],
  'V17-crawler-front': [65.8, 64.9, 19.6, 29.7]
}

const hydro = {
  H44: ['sprinter-144', 10, 39, 80, 25],
  H45: ['box-truck', 11, 32, 80, 30],
  H46: ['semi', 10, 42, 80, 28]
}
export const manualVehicles = (brand, fonts) => (page) => {
  const links = [],
    spots = []
  if (hydro[page.id] && brand) {
    const [model, x, y, w, h] = hydro[page.id]
    const { label, thumbnail: preview } = VEHICLE_MODELS[model]
    const target = { view: 'vehicles', task: 'configure', label, preview, group: 'Vehicle study' }
    if (page.id === 'H44') {
      try {
        target.design = vehicleExamples(brand, vehicleLogos(brand, fonts)).find((item) => item.model === model)
      } catch {
        return { links, spots }
      }
      if (!target.design) return { links, spots }
    } else target.study = model
    return {
      links: [target],
      spots: [
        {
          x: (page.width * x) / 100,
          y: (page.height * y) / 100,
          width: (page.width * w) / 100,
          height: (page.height * h) / 100,
          target
        }
      ]
    }
  }
  for (const [study, views] of Object.entries(MANUAL_VIEWS)) {
    const list = views.filter((v) => v.page === page.id)
    if (!list.length) continue
    const { label, thumbnail: preview } = VEHICLE_MODELS[study]
    const target = { view: 'vehicles', task: 'configure', label, preview, group: 'Vehicle study', study, plate: list[0].id }
    links.push(target)
    for (const view of list) {
      const [x, y, w, h] = regions[study === 'tractor' ? 'V14-cab' : view.id]
      spots.push({
        x: (page.width * x) / 100,
        y: (page.height * y) / 100,
        width: (page.width * w) / 100,
        height: (page.height * h) / 100,
        target: { ...target, plate: view.id, label: list.length > 1 ? label + ' · ' + view.title : label }
      })
    }
  }
  // Only the two oblique drawings overlap. Give the upper pickup priority.
  spots.sort((a, b) => Number(a.target.plate === 'G17-pickup') - Number(b.target.plate === 'G17-pickup'))
  return { spots, links }
}
