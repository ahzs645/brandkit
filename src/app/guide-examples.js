import { vehicleLogos } from '../mockups/vehicle-artwork.js'
import { apparelDesigns } from '../mockups/apparel-design.js'
import { brandMockups } from '../mockups/device-project.js'
import { apparelExamples, vehicleExamples, deviceExamples } from '../mockups/examples.js'
import { VEHICLE_MODELS, vehicleModel } from '../mockups/vehicle-models.js'
import { vehicleModels } from '../mockups/brand-vehicles.js'
import { hasProvinceFleet } from '../engine/workspace-sections.js'
import { FREIGHT } from '../mockups/freight.js'
import { provinceFleet } from '../mockups/province-fleet.js'
import { APPAREL_PRODUCTS } from '../mockups/apparel-layout.js'
import { designPreview } from '../mockups/StudioChrome.jsx'

export const guideExamples = (brand, fonts, entries) => {
  const examples = []
  let logos = []
  try {
    logos = vehicleLogos(brand, fonts)
  } catch {
    /* A design can use uploaded artwork alone. */
  }
  for (const { id: view, label: group } of entries) {
    if (!['vehicles', 'clothing', 'devices'].includes(view)) continue
    const supplied =
      view === 'vehicles'
        ? (brand.vehicles?.liveries ?? []).filter((d) => !vehicleModel(d.model)?.legacy || d.project)
        : view === 'clothing'
          ? apparelDesigns(brand)
          : brandMockups(brand)
    const designs = supplied.length
      ? supplied
      : view === 'vehicles'
        ? hasProvinceFleet(brand)
          ? []
          : vehicleExamples(brand, logos)
        : view === 'clothing'
          ? apparelExamples(brand, logos)
          : deviceExamples()
    for (const design of designs) {
      const model =
        view === 'vehicles'
          ? vehicleModel(design.model)
          : view === 'clothing'
            ? APPAREL_PRODUCTS[design.product]
            : null
      const preview = (supplied.length && designPreview(brand, view, design)) || model?.thumbnail
      examples.push({
        view,
        group,
        design,
        id: design.id,
        label: design.label ?? design.id,
        preview,
        ...(view === 'vehicles' && design.project?.manualView && { sourcePage: design.project.manualView.slice(0, 3) }),
        detail: design.description || model?.label || design.preset,
        task: 'configure'
      })
    }
    // The brand's own vehicles, unmarked, unless a design already shows one.
    if (view === 'vehicles') {
      for (const spec of vehicleModels(brand)) {
        const model = vehicleModel(spec.id)
        if (!model?.own || supplied.some((design) => design.model === spec.id)) continue
        const picture = brand.assets?.[spec.thumbnail]
        examples.push({
          view, group, id: 'vehicle-' + spec.id, label: spec.label, detail: spec.note || `${brand.name}’s own vehicle`, task: 'configure',
          design: { id: 'vehicle-' + spec.id, label: spec.label, model: spec.id, paint: spec.colour },
          preview: picture ? `data:image/${/\.png$/i.test(spec.thumbnail) ? 'png' : /\.jpe?g$/i.test(spec.thumbnail) ? 'jpeg' : 'webp'};base64,${picture}` : model.thumbnail
        })
      }
    }
    // The Province's fleet carries its own markings, so no other brand lists it.
    if (view === 'vehicles' && hasProvinceFleet(brand)) {
      for (const item of provinceFleet) {
        if (supplied.some((design) => design.id === item.id && design.project?.manualView === item.plate)) continue
        examples.push({
          view,
          group,
          study: item.model,
          plate: item.plate,
          label: item.label,
          preview: item.preview,
          sourcePage: item.page,
          detail: '1977 manual · ' + item.description,
          task: 'configure'
        })
      }
    } else if (view === 'vehicles') {
      // Large vehicles, in the brand's own artwork.
      for (const study of Object.keys(FREIGHT)) {
        const { label, thumbnail } = VEHICLE_MODELS[study]
        examples.push({ view, group, study, label, preview: thumbnail, detail: `With ${brand.name}’s own artwork`, task: 'configure' })
      }
    }
  }
  return examples
}
