// The Province pack is published separately from the application. Resolve its
// illustrated templates against the same page IDs as the manual reader, so
// existing installed packs can use new geometry without rewriting their JSON.
import { MANUAL_STUDIES, MANUAL_VIEWS } from './manual-fleet.js'
import { VEHICLE_MODELS } from './vehicle-models.js'

export const featuredPickup = 'g17-pickup'

// V14 includes the coupled vehicle and a cab study of the same illustration.
// The combined drawing is the destination for the full template.
const byPlate = new Map()
for (const [model, views] of Object.entries(MANUAL_VIEWS)) {
  for (const view of views) if (!byPlate.has(view.id)) byPlate.set(view.id, model)
}

export const provinceFleet = [featuredPickup, ...Object.keys(MANUAL_VIEWS).filter((id) => id !== featuredPickup)].map(
  (model) => {
    const { id: plate, page } = MANUAL_VIEWS[model].find((view) => view.page.startsWith('V'))
    const { label } = VEHICLE_MODELS[model]
    const pages = [...new Set([page, ...MANUAL_VIEWS[model].map((v) => v.page)])]
    return {
      id: 'bc-' + model,
      model,
      plate,
      page,
      label,
      description: pages.join(' · '),
      preview: new URL(`./examples/bc-province-1977/vehicles-${model}.webp`, import.meta.url).href
    }
  }
)

export const pickupExample = {
  view: 'vehicles',
  task: 'configure',
  study: featuredPickup,
  plate: MANUAL_STUDIES[featuredPickup].id,
  label: VEHICLE_MODELS[featuredPickup].label,
  preview: new URL('./examples/bc-province-1977/general-pickup.webp', import.meta.url).href
}

export const studyForTemplate = (template) => {
  const plate = template?.elements?.find(
    (element) => element.type === 'illustration' && byPlate.has(element.illustration)
  )?.illustration
  if (!plate) return null
  const study = byPlate.get(plate)
  const view = MANUAL_VIEWS[study].find((v) => v.id === plate)
  return {
    view: 'vehicles',
    study,
    plate,
    sourcePage: view.page,
    task: 'configure',
    group: 'Vehicles',
    label: VEHICLE_MODELS[study].label + ' · ' + view.page + ' · ' + view.title
  }
}
